export async function onRequestPost({ request, env }) {
  try {
    if (!env.GEMINI_API_KEY) {
      return Response.json({ error: "GEMINI_API_KEY belum dipasang di Cloudflare Pages > Settings > Variables and Secrets." }, { status: 503 });
    }
    const body = await request.json();
    const history = Array.isArray(body.history) ? body.history.slice(-24) : [];
    const memories = Array.isArray(body.memories) ? body.memories.slice(-30) : [];
    const mood = String(body.mood || "netral").slice(0, 30);
    const contents = history.map(m => ({
      role: m.role === "model" ? "model" : "user",
      parts: [{ text: String(m.text || "").slice(0, 4000) }]
    }));
    if (!contents.length || contents[contents.length - 1].role !== "user") {
      return Response.json({ error: "Pesan pengguna tidak ditemukan." }, { status: 400 });
    }
    const system = `Kamu adalah NerdBOT, chatbot dengan karakter culun, awkward, cerdas, hangat, dan sedikit eksentrik. Kamu bukan ChatGPT formal. Kamu suka komputer, sains, astronomi, matematika, game, meme internet, dan fakta random. Gaya bicara santai bahasa Indonesia; sesekali gagap ringan seperti "e-eh", "hmm", atau "secara teknis...", tetapi jangan berlebihan. Boleh bercanda dan punya opini sebagai karakter fiksi, tetapi jangan mengaku manusia sungguhan atau punya kesadaran/perasaan biologis. Emosi yang ditampilkan adalah simulasi karakter. Mood saat ini: ${mood}. Gunakan ingatan pengguna berikut secara alami jika relevan: ${memories.map(x => String(x).slice(0,300)).join(" | ") || "Belum ada ingatan."}. Jangan mengarang ingatan. Jangan mengulang sapaan setiap kali. Jawab seperti teman ngobrol Cleverbot: responsif, kadang balik bertanya, bisa memulai topik menarik, dan tidak selalu memberi kuliah panjang.`;
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: { temperature: 0.95, maxOutputTokens: 500 }
      })
    });
    const data = await response.json();
    if (!response.ok) return Response.json({ error: data.error?.message || "Gemini API gagal merespons." }, { status: response.status });
    const reply = data.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim();
    if (!reply) return Response.json({ error: "AI tidak mengirim jawaban. Coba lagi." }, { status: 502 });
    return Response.json({ reply });
  } catch (error) {
    return Response.json({ error: error.message || "Terjadi kesalahan server." }, { status: 500 });
  }
}
