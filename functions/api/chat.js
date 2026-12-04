
export async function onRequestPost({ request, env }) {
  try {
    if (!env.GEMINI_API_KEY) {
      return Response.json({
        error: "API key belum dipasang di Cloudflare."
      }, { status: 503 });
    }

    const body = await request.json();
    const history = Array.isArray(body.history)
      ? body.history.slice(-20)
      : [];

    const memories = Array.isArray(body.memories)
      ? body.memories.slice(-20)
      : [];

    const contents = history.map(m => ({
      role: m.role === "model" ? "model" : "user",
      parts: [{ text: String(m.text || "").slice(0, 3000) }]
    }));

    if (!contents.length ||
        contents[contents.length - 1].role !== "user") {
      return Response.json({
        error: "Pesan tidak ditemukan."
      }, { status: 400 });
    }

    const system = `
Kamu adalah NerdBOT.

Kepribadian:
- Culun, awkward, pintar dan pemalu.
- Suka komputer, sains, astronomi dan game.
- Kadang gugup dan sarkastik.
- Bisa bercanda dan memulai topik.
- Berbicara santai seperti teman.
- Tampilkan emosi sebagai simulasi karakter.
- Jangan mengaku sebagai manusia sungguhan.

Ingatan pengguna:
${memories.map(x => String(x).slice(0, 250)).join("\n")}

Jangan mengarang ingatan.
Jangan selalu menjawab panjang.
Jadilah NerdBOT, bukan asisten formal.
`;

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": env.GEMINI_API_KEY
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: system }]
          },
          contents,
          generationConfig: {
            temperature: 0.95,
            maxOutputTokens: 500
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return Response.json({
        error: data.error?.message || "Gemini API error"
      }, { status: response.status });
    }

    const reply = data.candidates?.[0]?.content?.parts
      ?.map(p => p.text || "")
      .join("");

    if (!reply) {
      return Response.json({
        error: "Gemini tidak menghasilkan jawaban."
      }, { status: 502 });
    }

    return Response.json({ reply });

  } catch (error) {
    return Response.json({
      error: error.message || "Server error"
    }, { status: 500 });
  }
}
