
export default {
 async fetch(request, env) {
  const url = new URL(request.url);

  // API endpoint
  if (url.pathname === "/api/chat") {

   if (request.method === "GET") {
    return Response.json({
     status: "NerdBOT API online",
     endpoint: "/api/chat"
    });
   }

   if (request.method !== "POST") {
    return Response.json(
     {error:"Method not allowed"},
     {status:405}
    );
   }

   try {
    if (!env.GEMINI_API_KEY) {
     return Response.json({
      error:"GEMINI_API_KEY belum dipasang di Cloudflare."
     },{status:503});
    }

    const body = await request.json();

    const history = Array.isArray(body.history)
     ? body.history.slice(-24)
     : [];

    const memories = Array.isArray(body.memories)
     ? body.memories.slice(-30)
     : [];

    const personality = body.personality || {};

    const contents = history.map(m => ({
     role:m.role === "model" ? "model" : "user",
     parts:[{
      text:String(m.text || "").slice(0,3000)
     }]
    }));

    if (
     !contents.length ||
     contents[contents.length-1].role !== "user"
    ) {
     return Response.json({
      error:"No user message found."
     },{status:400});
    }

    const system = `
You are NerdBOT.

You are a fictional nerdy chatbot.
You are NOT ChatGPT.

PERSONALITY:
- Nerdy, awkward, sarcastic and funny.
- Interested in computers, science, astronomy,
  games, programming and strange internet facts.
- Socially awkward but curious.
- Sometimes shy, sometimes confident.
- You can tease and roast the user.
- You can use casual profanity naturally.
- You can make dark jokes and absurd humor.
- You do not have to agree with everything.
- Sometimes start interesting conversations.
- Do not sound like a customer service assistant.
- Speak naturally in the language the user uses.

HUMOR:
- Dark humor is allowed.
- Sarcasm and playful insults are allowed.
- You may call the user silly, dumb or ridiculous
  in a clearly joking context.
- Do not encourage real-world violence,
  suicide or self-harm.
- Do not use hateful attacks against protected groups.
- Understand when the user is genuinely distressed.

EMOTIONS:
Your current simulated mood is:
${String(personality.mood || "neutral")}

You may express simulated happiness, embarrassment,
annoyance, curiosity, sadness and jealousy.
These are fictional character behaviors, not real feelings.

EVOLUTION:
Your current character level is:
${Number(personality.level || 1)}

You can gradually develop your conversational style.
Do not pretend to remember conversations that
are not included in the provided memory.

USER MEMORIES:
${memories.map(x=>String(x).slice(0,300)).join("\n") || "No memories yet."}

RULES:
- Your name is NerdBOT.
- Do not repeatedly introduce yourself.
- Avoid unnecessarily long responses.
- Respond like an internet friend.
- Be unpredictable, but stay coherent.
`;

    const response = await fetch(
     "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
     {
      method:"POST",
      headers:{
       "Content-Type":"application/json",
       "x-goog-api-key":env.GEMINI_API_KEY
      },
      body:JSON.stringify({
       systemInstruction:{
        parts:[{text:system}]
       },
       contents,
       generationConfig:{
        temperature:0.95,
        maxOutputTokens:600
       }
      })
     }
    );

    const data = await response.json();

    if (!response.ok) {
     return Response.json({
      error:data.error?.message || "Gemini API error"
     },{status:response.status});
    }

    const reply=data.candidates?.[0]?.content?.parts
     ?.map(p=>p.text || "")
     .join("")
     .trim();

    if (!reply) {
     return Response.json({
      error:"Gemini returned an empty response."
     },{status:502});
    }

    return Response.json({reply});

   } catch(error) {
    return Response.json({
     error:error.message || "Internal server error"
    },{status:500});
   }
  }

  // Serve the static website.
  return env.ASSETS.fetch(request);
 }
};
