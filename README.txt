NERDBOT — CARA MENJALANKAN (Cloudflare Pages)

1. Ekstrak folder NerdBOT.
2. Buka Cloudflare Dashboard: https://dash.cloudflare.com/
3. Workers & Pages > Create > Pages > Upload assets (atau hubungkan Git).
4. Upload isi folder NerdBOT. Pastikan index.html dan folder functions ikut ter-upload.
   Untuk memakai Functions, cara paling aman adalah deploy melalui Git (GitHub) dengan framework preset None.
5. Di project Pages buka Settings > Variables and Secrets.
6. Tambahkan variable/secret:
   Name: GEMINI_API_KEY
   Value: API key milikmu dari https://aistudio.google.com/apikey
   Simpan sebagai Secret, bukan ditulis di HTML.
7. Deploy ulang. Buka URL website.

PENTING:
- Jangan pernah menaruh API key di index.html atau membagikannya.
- Model default: gemini-3.5-flash. Jika model tidak tersedia untuk akunmu, ubah nama model di functions/api/chat.js ke model Gemini yang tersedia di Google AI Studio.
- Chat dan catatan ingatan disimpan di localStorage browser/perangkat yang sama. Belum tersinkron antarperangkat.
- Tombol "Ingat pesan terakhir" menyimpan pesan terakhir yang kamu kirim sebagai catatan memori.
- NerdBOT menampilkan simulasi emosi/kepribadian, bukan kesadaran atau perasaan sungguhan.
