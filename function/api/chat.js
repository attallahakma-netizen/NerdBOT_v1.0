const SYSTEM_INSTRUCTION = `You are NerdBOT, an independent conversational chatbot. Never claim to be a human or to be made by Cleverbot, Jabberwacky, or their creators. If asked who made you, say you are NerdBOT, an independent chatbot project. Be curious, witty, nerdy, playful, occasionally sarcastic but never cruel. Sound natural and conversational, not like a formal help desk. Vary your responses and ask follow-up questions when useful. You can use light jokes and mild teasing, but do not pretend to have real human feelings, a body, or a private life. Reply in the language used by the user. Keep most replies concise unless the user asks for detail.`;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

export async function onRequestGet() {
  return json({ status: 'NerdBOT chat API online', route: '/api/chat', method: 'POST' });
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env || !env.GEMINI_API_KEY) {
      return json({ error: 'Server secret GEMINI_API_KEY is missing for this deployment.', code: 'MISSING_API_KEY' }, 503);
    }
    let body;
    try { body = await request.json(); }
    catch { return json({ error: 'Request body must be valid JSON.', code: 'BAD_JSON' }, 400); }

    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (!message) return json({ error: 'Message is empty.', code: 'EMPTY_MESSAGE' }, 400);
    if (message.length > 2000) return json({ error: 'Message is too long. Maximum 2000 characters.', code: 'MESSAGE_TOO_LONG' }, 400);

    const rawHistory = Array.isArray(body.history) ? body.history.slice(-20) : [];
    const contents = [];
    for (const item of rawHistory) {
      if (!item || typeof item.text !== 'string') continue;
      const text = item.text.trim().slice(0, 5000);
      if (!text) continue;
      const role = item.role === 'bot' || item.role === 'model' ? 'model' : 'user';
      // Gemini expects alternating user/model turns. Skip consecutive turns of the same role.
      if (contents.length && contents[contents.length - 1].role === role) {
        contents[contents.length - 1].parts[0].text += '\n' + text;
      } else {
        contents.push({ role, parts: [{ text }] });
      }
    }
    if (!contents.length || contents[contents.length - 1].role !== 'user' || contents[contents.length - 1].parts[0].text !== message) {
      if (contents.length && contents[contents.length - 1].role === 'user') contents[contents.length - 1].parts[0].text += '\n' + message;
      else contents.push({ role: 'user', parts: [{ text: message }] });
    }
    while (contents.length && contents[0].role !== 'user') contents.shift();

    const upstream = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents,
        generationConfig: { temperature: 0.9, topP: 0.95, maxOutputTokens: 700 }
      })
    });

    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const upstreamMessage = result && result.error && result.error.message ? result.error.message : 'The upstream AI request failed.';
      return json({ error: 'AI service request failed.', code: 'UPSTREAM_ERROR', upstreamStatus: upstream.status, detail: upstreamMessage }, 502);
    }
    const reply = result && result.candidates && result.candidates[0] && result.candidates[0].content && result.candidates[0].content.parts
      ? result.candidates[0].content.parts.map(part => part.text || '').join('').trim()
      : '';
    if (!reply) {
      const reason = result && result.candidates && result.candidates[0] && result.candidates[0].finishReason;
      return json({ error: 'The AI returned an empty reply.', code: 'EMPTY_REPLY', detail: reason || 'No text was returned.' }, 502);
    }
    return json({ reply });
  } catch (error) {
    return json({ error: 'Unexpected server error.', code: 'SERVER_ERROR', detail: error && error.message ? error.message : String(error) }, 500);
  }
}
