NERDBOT — CLOUDFLARE PAGES (GITHUB INTEGRATION)

FILES
- index.html: page structure
- style.css: design and responsive layout
- script.js: chat UI, local conversation history, copy and text-to-speech
- functions/api/chat.js: secure server-side chat endpoint at POST /api/chat
- assets/favicon.svg: browser icon

IMPORTANT DEPLOYMENT SETUP
1. Put the CONTENTS of this folder in the ROOT of your GitHub repository. Do not put them inside an extra nested NerdBOT/NerdBOT folder.
2. Keep the functions folder exactly as: functions/api/chat.js
3. In Cloudflare Pages > your project > Settings > Build:
   - Framework preset: None
   - Build command: leave empty
   - Build output directory: .
   - Root directory: / (repository root)
4. In Settings > Variables and Secrets > Production, add an encrypted Secret:
   Name: GEMINI_API_KEY
   Value: your own Gemini API key
   Never commit the key to GitHub.
5. Save the secret, then trigger a NEW deployment after adding the secret.
6. If you also test Preview deployments, add GEMINI_API_KEY to Preview too.

TEST
Open https://YOUR-SITE.pages.dev/api/chat
Expected: {"status":"NerdBOT chat API online","route":"/api/chat","method":"POST"}
Then open the home page and send a message. The browser sends POST /api/chat.

IMPORTANT
Cloudflare Pages Direct Upload does not support Pages Functions. This project must deploy through the connected Git repository (as shown in the user's Cloudflare screenshot), or with Wrangler. Do not use dashboard Direct Upload for this Functions-based project.

API KEY SAFETY
The key is read only on the server as env.GEMINI_API_KEY. It is not included in browser files.
