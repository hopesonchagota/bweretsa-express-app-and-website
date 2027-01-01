// Private chat inside the app (help and support). Used by customers and staff.
import { sb, state, h, esc, $, toast, guard, queue, uploadFile, signedUrl, fmtTime, fmtDate } from './lib.js?v=36';
import { setting } from './data.js?v=36';
import { apiUrl } from './config.js?v=36';

queue.register('message', async (p) => { const { error } = await sb.from('messages').insert(p); if (error) throw error; });

/** Show a chat thread inside `el`. Returns a function that stops the live updates. */
export async function mountChat(el, convId, { admin = false, quickReplies = null } = {}) {
  const quick = Array.isArray(quickReplies)
    ? quickReplies
    : admin
      ? setting('quick_replies').split('||').map((s) => s.trim()).filter(Boolean)
      : [];
  el.innerHTML = h`<div class="chat">
    <div class="chat-log" aria-live="polite"></div>
    ${quick.length ? h`<div class="quick">${quick.map((q) => h`<button type="button" data-q="${q}">${q}</button>`)}</div>` : ''}
    <form class="chat-form">
      <label class="icon-btn" title="Attach a photo" style="margin:0;cursor:pointer">&#128247;<input type="file" accept="image/*" hidden></label>
      <textarea rows="1" placeholder="Type a message" aria-label="Message"></textarea>
      <button class="btn sm" type="submit">Send</button>
    </form></div>`.toString();
  const log = $('.chat-log', el), form = $('form', el), ta = $('textarea', el), file = $('input[type=file]', el);
  const mineSender = admin ? 'owner' : 'customer';
  let msgs = [];

  async function bubble(m) {
    if (m.hidden && !admin) return '';
    const cls = m.sender === 'system' ? 'system' : m.sender === mineSender ? 'mine' : 'theirs';
    let photo = '';
    if (m.photo_url) { const u = await signedUrl('chat-photos', m.photo_url); if (u) photo = `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="Photo in chat" loading="lazy"></a>`; }
    const seen = cls === 'mine' ? (m.read_at ? ' &#10003;&#10003; seen' : ' &#10003; sent') : '';
    const auto = m.sender === 'system' ? ' (automatic)' : '';
    const hid = m.hidden ? ' [hidden from customer]' : '';
    return `<div class="msg ${cls}" data-id="${esc(m.id)}">${photo}${esc(m.body || '')}<small>${esc(fmtTime(m.sent_at))}${auto}${seen}${hid}</small></div>`;
  }
  async function renderAll() {
    const parts = []; let lastDay = '';
    for (const m of msgs) {
      const day = fmtDate(m.sent_at);
      if (day !== lastDay) { parts.push(`<div class="msg system">${esc(day)}</div>`); lastDay = day; }
      parts.push(await bubble(m));
    }
    log.innerHTML = parts.join('') || '<p class="muted center">No messages yet. Say hello!</p>';
    log.scrollTop = log.scrollHeight;
  }
  async function markRead() { try { await sb.rpc('mark_conversation_read', { p_conv: convId }); } catch { /* ignore */ } }
  const { data, error } = await sb.from('messages').select('*').eq('conversation_id', convId).order('sent_at');
  if (error) { log.innerHTML = `<p class="err">${esc(error.message)}</p>`; return () => {}; }
  msgs = data; await renderAll(); markRead();

  const chan = sb.channel('chat-' + convId + '-' + Math.random().toString(36).slice(2, 6))
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: 'conversation_id=eq.' + convId }, async (p) => {
      if (msgs.some((m) => m.id === p.new.id)) return;
      msgs.push(p.new); await renderAll();
      if (p.new.sender !== mineSender) markRead();
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: 'conversation_id=eq.' + convId }, async (p) => {
      const i = msgs.findIndex((m) => m.id === p.new.id); if (i >= 0) { msgs[i] = p.new; await renderAll(); }
    }).subscribe();

  el.addEventListener('click', (e) => { const q = e.target.closest('[data-q]'); if (q) { ta.value = q.dataset.q; ta.focus(); } });
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = ta.value.trim(); const f = file.files[0];
    if (!body && !f) return;
    await guard($('button[type=submit]', form), async () => {
      const payload = { conversation_id: convId, sender: mineSender, body: body || null };
      if (!navigator.onLine) {
        if (f) { toast('Photos can only be sent when you are online.', 'error'); return; }
        queue.add('message', payload); ta.value = ''; toast('You are offline. The message will be sent when you are back online.'); return;
      }
      if (f) payload.photo_url = await uploadFile('chat-photos', convId, f);
      const { data: row, error: err } = await sb.from('messages').insert(payload).select().single();
      if (err) throw err;
      ta.value = ''; file.value = '';
      if (!msgs.some((m) => m.id === row.id)) { msgs.push(row); await renderAll(); }
      const notifyChat = async () => {
        let token = state.session?.access_token;
        if (!token && sb) {
          try {
            const { data: sd } = await sb.auth.getSession();
            if (sd?.session) { state.session = sd.session; token = sd.session.access_token; }
          } catch { /* ignore */ }
        }
        if (!token) return;
        const sendReq = (tok) => fetch(apiUrl('/api/notify-message'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
          body: JSON.stringify({ convId, sender: mineSender, body: body || '' }),
        });
        try {
          let r = await sendReq(token);
          if (r.status === 401 && sb) {
            const { data: sd } = await sb.auth.refreshSession().catch(() => ({ data: null }));
            if (sd?.session?.access_token) {
              state.session = sd.session;
              r = await sendReq(sd.session.access_token);
            }
          }
          if (r.status === 404) {
            if (admin) toast('Email server not running on this site.', 'error');
            return;
          }
          const out = await r.json().catch(() => ({}));
          if (!r.ok) {
            if (admin) toast('Email alert failed: ' + (out.error || 'HTTP ' + r.status), 'error');
            else console.warn('Chat email alert failed:', r.status, out.error);
            return;
          }
          if (!out.sent && !out.throttled && out.error) {
            if (admin) toast('Email alert not sent: ' + out.error, 'error');
            else console.warn('Chat email alert not sent:', out.error);
          }
        } catch (netErr) {
          if (admin) toast('Could not reach email server.', 'error');
          else console.warn('Chat email network error:', netErr?.message || netErr);
        }
      };
      notifyChat();
    });
  });
  return () => { sb.removeChannel(chan); };
}
