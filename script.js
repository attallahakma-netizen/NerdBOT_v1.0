(() => {
  const $ = (id) => document.getElementById(id);
  const STORAGE_KEY = 'nerdbot_conversations_v1';
  const ACTIVE_KEY = 'nerdbot_active_conversation_v1';
  const messagesEl = $('messages');
  const form = $('chatForm');
  const input = $('messageInput');
  const sendButton = $('sendButton');
  const typingRow = $('typingRow');
  const ttsToggle = $('ttsToggle');
  let conversations = loadConversations();
  let activeId = localStorage.getItem(ACTIVE_KEY);
  let busy = false;
  let toastTimer;

  function loadConversations() {
    try { const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); return Array.isArray(parsed) ? parsed : []; }
    catch { return []; }
  }
  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    localStorage.setItem(ACTIVE_KEY, activeId || '');
    $('saveStatus').textContent = 'Saved just now';
  }
  function activeConversation() { return conversations.find(c => c.id === activeId); }
  function makeConversation() {
    const c = { id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), title: 'New conversation', updated: Date.now(), messages: [] };
    conversations.unshift(c); activeId = c.id; save(); return c;
  }
  function ensureConversation() { return activeConversation() || makeConversation(); }
  function timeLabel(ts) { return new Date(ts || Date.now()).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}); }
  function showToast(text) {
    const el = $('toast'); el.textContent = text; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }
  function addMessage(role, text, timestamp = Date.now(), renderActions = true) {
    const article = document.createElement('article');
    article.className = `message ${role === 'user' ? 'user-message' : 'bot-message'}`;
    const avatar = document.createElement('div'); avatar.className = `avatar ${role === 'user' ? 'user-avatar' : 'bot-avatar'}`; avatar.textContent = role === 'user' ? 'Y' : 'N';
    const content = document.createElement('div'); content.className = 'message-content';
    const name = document.createElement('div'); name.className = 'message-name'; name.textContent = role === 'user' ? 'You' : 'NerdBOT';
    const time = document.createElement('span'); time.className = 'message-time'; time.textContent = timeLabel(timestamp); name.append(time);
    const bubble = document.createElement('div'); bubble.className = 'bubble'; bubble.textContent = text;
    content.append(name, bubble);
    if (role === 'bot' && renderActions) {
      const actions = document.createElement('div'); actions.className = 'message-actions';
      const copy = document.createElement('button'); copy.className = 'copy-button'; copy.type = 'button'; copy.textContent = '▢ Copy'; copy.addEventListener('click', () => copyText(text));
      const speak = document.createElement('button'); speak.className = 'speak-button'; speak.type = 'button'; speak.textContent = '◖ Speak'; speak.addEventListener('click', () => speakText(text));
      actions.append(copy, speak); content.append(actions);
    }
    article.append(avatar, content); messagesEl.append(article); messagesEl.scrollTop = messagesEl.scrollHeight;
  }
  function renderConversation() {
    messagesEl.innerHTML = '';
    const c = activeConversation();
    if (!c || !c.messages.length) {
      addMessage('bot', "Hey. I'm NerdBOT. Ask me something, tell me a weird fact, or just say hi. I promise to be at least moderately interesting.");
    } else c.messages.forEach(m => addMessage(m.role, m.text, m.timestamp));
    $('conversationStatus').textContent = c && c.messages.length ? `${c.messages.length} messages · saved locally` : 'Ready when you are.';
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); showToast('Reply copied!'); }
    catch { const area = document.createElement('textarea'); area.value = text; document.body.append(area); area.select(); document.execCommand('copy'); area.remove(); showToast('Reply copied!'); }
  }
  function speakText(text) {
    if (!('speechSynthesis' in window)) { showToast('Text-to-speech is not supported in this browser.'); return; }
    speechSynthesis.cancel(); const utterance = new SpeechSynthesisUtterance(text); utterance.lang = 'en-US'; utterance.rate = 1; speechSynthesis.speak(utterance);
  }
  function setBusy(value) { busy = value; sendButton.disabled = value; input.disabled = value; typingRow.hidden = !value; $('conversationStatus').textContent = value ? 'Thinking of a reply…' : 'Ready for another message.'; if (value) messagesEl.scrollTop = messagesEl.scrollHeight; }
  function errorMessage(data, status) {
    const code = data && (data.code || data.error_code);
    const detail = data && (data.detail || data.error || data.message);
    if (code === 'MISSING_API_KEY') return 'The server cannot find GEMINI_API_KEY. Check that it is saved under Production → Variables and Secrets, then redeploy.';
    if (code === 'UPSTREAM_ERROR') return `The AI service returned HTTP ${data.upstreamStatus || status}. ${detail || 'Check the API key, model access, and quota.'}`;
    if (code === 'BAD_JSON') return 'The server received an invalid response. Please try again.';
    return `${detail || 'The server could not complete the request.'}${code ? ` [${code}]` : ` [HTTP ${status}]`}`;
  }
  async function sendMessage(text) {
    if (busy || !text.trim()) return;
    const c = ensureConversation(); const now = Date.now();
    c.messages.push({role:'user', text:text.trim(), timestamp:now});
    if (c.messages.length === 1) c.title = text.trim().slice(0, 48);
    c.updated = now; save(); addMessage('user', text.trim(), now);
    input.value = ''; updateCount(); setBusy(true);
    try {
      const history = c.messages.slice(-20).map(m => ({role:m.role, text:m.text}));
      const response = await fetch('/api/chat', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({message:text.trim(), history})});
      let data;
      try { data = await response.json(); } catch { throw new Error(`The server returned non-JSON content (HTTP ${response.status}). Confirm that functions/api/chat.js is deployed.`); }
      if (!response.ok || !data.reply) throw new Error(errorMessage(data, response.status));
      const reply = String(data.reply).trim(); const timestamp = Date.now();
      c.messages.push({role:'bot', text:reply, timestamp}); c.updated = timestamp; save(); addMessage('bot', reply, timestamp);
      if (ttsToggle.checked) speakText(reply);
    } catch (err) {
      const message = err && err.message ? err.message : 'Unknown connection error.';
      addMessage('bot', `I couldn't answer that. ${message}`);
      showToast('Chat request failed — see the error in the conversation.');
    } finally { setBusy(false); input.disabled = false; input.focus(); }
  }
  function updateCount() { $('charCount').textContent = `${input.value.length} / 2000`; input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 130) + 'px'; }
  function openHistory() {
    const list = $('historyList'); list.innerHTML = '';
    if (!conversations.length) { const p = document.createElement('p'); p.textContent = 'No saved conversations yet.'; p.className = 'modal-note'; list.append(p); }
    conversations.forEach(c => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'history-item';
      const title = document.createElement('strong'); title.textContent = c.title || 'Conversation';
      const sub = document.createElement('small'); sub.textContent = `${c.messages.length} messages · ${new Date(c.updated).toLocaleString()}`;
      b.append(title, sub); b.addEventListener('click', () => { activeId = c.id; save(); renderConversation(); $('historyDialog').close(); }); list.append(b);
    });
    $('historyDialog').showModal();
  }
  form.addEventListener('submit', e => { e.preventDefault(); sendMessage(input.value); });
  input.addEventListener('input', updateCount);
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
  $('newChatButton').addEventListener('click', () => { if (busy) return; makeConversation(); renderConversation(); input.focus(); });
  $('clearButton').addEventListener('click', () => { if (busy) return; const c = activeConversation(); if (c) { c.messages = []; c.title = 'New conversation'; c.updated = Date.now(); save(); } renderConversation(); showToast('Conversation cleared.'); });
  $('historyButton').addEventListener('click', openHistory);
  $('aboutButton').addEventListener('click', () => $('aboutDialog').showModal());
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => $(b.dataset.close).close()));
  $('stopSpeechButton').addEventListener('click', () => { if ('speechSynthesis' in window) speechSynthesis.cancel(); });
  if (!activeConversation()) makeConversation();
  renderConversation(); updateCount();
})();
