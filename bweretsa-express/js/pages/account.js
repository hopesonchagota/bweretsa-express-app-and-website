// Signed-in customer pages: orders, tracking, notifications, messages, profile.
import { sb, state, h, raw, esc, $, $$, on, go, num, fmtDate, fmtDateTime, toast, guard, confirmBox, cart, STATUS_LABEL, PAY_LABEL, statusBadge, ROLE_LABEL } from '../lib.js?v=36';
import { setting, flag, introVideo } from '../data.js?v=36';
import { stars, itemsTable, customerOrderInfo, timeline, loadOrderBundle, trackBar, statusText } from './shared.js?v=36';
import { videoBlock, bindVideo, friendly } from './public.js?v=36';
import { orderMessage } from './shop.js?v=36';
import { mountChat } from '../chat.js?v=36';
import { waLink } from '../lib.js?v=36';
import { adVideoBlock, stickmanBlock, bindStickmanPlayers } from '../stickman.js?v=36';

export async function signOutFlow() {
  if (!(await confirmBox('Do you want to sign out?', 'Sign out', 'Sign out'))) return;
  await sb.auth.signOut(); go('/'); toast('You are signed out.');
}

// ---------- welcome video, shown once after the first sign-in ----------
export async function watch(ctx) {
  const v = introVideo();
  const done = async () => {
    await sb.from('customers').update({ welcome_video_seen: true, welcome_video_seen_at: new Date().toISOString() }).eq('id', state.customer.id);
    state.customer.welcome_video_seen = true;
  };
  ctx.render(h`<div class="narrow"><h1>Welcome, ${(state.customer.name || '').split(' ')[0]}!</h1>
  <p>Watch this short step-by-step guide to see how to browse, add items, make a custom order, chat, and track your delivery.</p>
  ${raw(adVideoBlock())}
  <div style="margin-top:14px">${raw(stickmanBlock('tutorial'))}</div>
  ${v ? h`<div style="margin-top:14px">${videoBlock(v, { heading: false })}</div>` : ''}
  <div class="row" style="margin-top:14px"><button class="btn" id="start">Start shopping</button><button class="btn ghost" id="skip">Skip</button></div></div>`);
  bindVideo(ctx.view);
  ctx.onLeave(bindStickmanPlayers(ctx.view));
  $('#start').addEventListener('click', async () => { await done(); go('/shop'); });
  $('#skip').addEventListener('click', async () => { await done(); go('/'); });
}

// ---------- orders ----------
const ACTIVE = ['new', 'confirmed', 'bought', 'on_the_way'];
export async function orders(ctx) {
  const { data, error } = await sb.from('orders').select('*').eq('customer_id', state.customer.id).order('created_at', { ascending: false });
  if (error) throw error;
  const all = data || [];
  const activeList = all.filter((o) => ACTIVE.includes(o.status));
  const historyList = all.filter((o) => !ACTIVE.includes(o.status));

  const orderCard = (o, isActive) => h`<div class="card">
    <div class="row between"><b>${o.order_code}</b>${statusBadge(o.status)}</div>
    <p class="small muted">Placed ${fmtDate(o.created_at)} &middot; For ${fmtDate(o.delivery_date)}</p>
    <p class="small">${statusText(o)}</p>
    <div class="row">
      <a class="btn sm" href="#/account/orders/${o.id}">${isActive ? 'Track & message' : 'View details'}</a>
      ${isActive ? h`<a class="btn sm ghost" href="#/account/orders/${o.id}?chat=1">&#128172; Message</a>` : h`<button class="btn sm ghost" data-re="${o.id}">Order again</button>`}
    </div>
  </div>`;

  ctx.render(h`<h1>Orders</h1>
  <div class="chips" style="margin-bottom:14px">
    <button type="button" class="chip active" data-jump="#activeOrdersSec">Active orders (${activeList.length})</button>
    <button type="button" class="chip" data-jump="#orderHistorySec">Order history (${historyList.length})</button>
  </div>

  <section id="activeOrdersSec">
    <h2>Active orders</h2>
    ${activeList.length
      ? h`<div class="grid g2">${activeList.map((o) => orderCard(o, true))}</div>`
      : h`<div class="card center"><h3>No active orders</h3><p>Open Shop to place a new order, or finish sending items in your Cart.</p><a class="btn" href="#/shop">Open Shop</a> <a class="btn ghost" href="#/cart">Open Cart</a></div>`}
  </section>

  <section id="orderHistorySec" style="margin-top:22px">
    <h2>Order history</h2>
    ${historyList.length
      ? h`<div class="grid g2">${historyList.map((o) => orderCard(o, false))}</div>`
      : h`<div class="card center"><p class="muted" style="margin:0">Your delivered and past orders will appear here.</p></div>`}
  </section>`);

  on(ctx.view, 'click', '[data-jump]', (e, b) => {
    const el = $(b.dataset.jump, ctx.view);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  on(ctx.view, 'click', '[data-re]', (e, b) => guard(b, () => reorder(b.dataset.re)));
}
async function reorder(id) {
  const { data } = await sb.from('order_items').select('*').eq('order_id', id);
  (data || []).forEach((i) => cart.add({ product_id: i.product_id, name: i.item_name, unit: i.unit, qty: i.quantity, market: i.market || '', note: i.note || '' }));
  toast('Items added to your cart. Please check them.', 'success'); go('/cart');
}

export async function orderDetail(ctx) {
  const b = await loadOrderBundle(ctx.params.id);
  const o = b.order;
  if (!o) { ctx.render(h`<div class="card center"><h2>Order not found</h2><a class="btn" href="#/account/orders">Orders</a></div>`); return; }
  const canCancel = ['new', 'confirmed'].includes(o.status);
  const canRate = ['delivered', 'paid'].includes(o.status) && !b.feedback;
  ctx.render(h`<p><a href="#/account/orders">&larr; Orders</a></p>
  <div class="row between"><h1 style="margin:0">${o.order_code}</h1>${statusBadge(o.status)}</div>
  <p class="muted">Placed ${fmtDateTime(o.created_at)} &middot; ${o.collection_type === 'collection' ? 'Collection' : 'Delivery'}: ${o.delivery_place} on ${fmtDate(o.delivery_date)}${o.urgent ? ' (urgent)' : ''}</p>
  <div class="card">${trackBar(o.status)}<p><b>${statusText(o)}</b></p>
    <p class="small muted">Message us in the order chat below to confirm your items, delivery details, and discuss pricing.</p>
  </div>
  <div class="grid g2" style="margin-top:14px"><div><h3>Items</h3>${itemsTable(b.items)}${o.notes ? h`<p class="small"><b>Your note:</b> ${o.notes}</p>` : ''}</div>
    <div><h3>Payment &amp; chat</h3>${customerOrderInfo(o, b.payments)}</div></div>
  <div class="card" style="margin-top:14px"><h3>Updates from the business</h3>${timeline(b.history)}</div>
  <div class="row" style="margin:14px 0">${canCancel ? h`<button class="btn danger sm" id="cancel">Cancel this order</button>` : ''}<button class="btn ghost sm" id="again">Order these items again</button></div>
  ${canRate ? h`<div class="card"><h3>Rate this order</h3><form id="rf"><div class="row" id="starpick">${[1, 2, 3, 4, 5].map((n) => h`<label class="check" style="margin:0"><input type="radio" name="r" value="${n}" ${n === 5 ? 'checked' : ''}>${n}&#9733;</label>`)}</div>
    <label for="rc">Comment (optional)</label><textarea id="rc"></textarea>
    <label class="check"><input type="checkbox" id="rp"> You may show my first name and comment on the website.</label><button class="btn" type="submit">Send my rating</button></form></div>`
    : b.feedback ? h`<div class="card"><h3>Your rating</h3><p>${stars(b.feedback.rating)} ${b.feedback.comment || ''}</p><p class="small muted">${b.feedback.approved ? 'Shown on the website.' : 'Thank you. Ratings appear on the website only after the business approves them.'}</p></div>` : ''}
  <h3 style="margin-top:18px" id="chat-heading">Chat about this order</h3><p class="small muted">Send messages directly to Bweretsa Express inside the app — we will confirm availability, delivery, and discuss pricing here.</p><div id="chat"></div>`);
  if (b.conv) { const stop = await mountChat($('#chat', ctx.view), b.conv.id); ctx.onLeave(stop); }
  if (ctx.query.chat === '1') {
    setTimeout(() => { $('#chat-heading', ctx.view)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 150);
  }
  $('#again')?.addEventListener('click', (e) => guard(e.target, () => reorder(o.id)));
  $('#cancel')?.addEventListener('click', async () => {
    if (!(await confirmBox('Cancel this order?', 'Yes, cancel'))) return;
    const { data, error } = await sb.rpc('cancel_order', { p_order: o.id });
    if (error) return toast(error.message, 'error');
    toast(data ? 'Order cancelled.' : 'This order can no longer be cancelled. Please chat with us.', data ? 'success' : 'error');
    orderDetail(ctx);
  });
  $('#rf')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    await guard($('button', e.target), async () => {
      const { error } = await sb.from('feedback').insert({ order_id: o.id, customer_id: state.customer.id, rating: Number($('input[name=r]:checked').value), comment: $('#rc').value.trim() || null, show_publicly: $('#rp').checked });
      if (error) throw error;
      toast('Thank you for your rating!', 'success'); orderDetail(ctx);
    });
  });
}

// ---------- notifications ----------
export async function notifications(ctx) {
  const { data } = await sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(100);
  const list = data || [];
  ctx.render(h`<h1>Notifications</h1>${list.length ? h`<div class="card" style="padding:0">${list.map((n) => h`<a class="n ${n.read ? '' : 'unread'}" href="${n.link || '#/account/orders'}" style="display:block;padding:12px 16px;border-bottom:1px solid var(--line);text-decoration:none;color:inherit;${n.read ? '' : 'background:var(--yellow)'}">${n.text}<br><small class="muted">${fmtDateTime(n.created_at)}</small></a>`)}</div>` : h`<div class="card center"><p>No notifications yet. We will tell you here when your order moves forward.</p></div>`}`);
  if (list.some((n) => !n.read)) { await sb.from('notifications').update({ read: true }).eq('user_id', state.session.user.id).eq('read', false); state.unread = 0; }
}

// ---------- chat with the business ----------
export async function messages(ctx) {
  const { data: convs } = await sb.from('conversations').select('*').eq('customer_id', state.customer.id).order('last_message_at', { ascending: false });
  const list = convs || [];
  const ids = list.filter((c) => c.order_id).map((c) => c.order_id);
  const { data: ords } = ids.length ? await sb.from('orders').select('id,order_code').in('id', ids) : { data: [] };
  const code = Object.fromEntries((ords || []).map((o) => [o.id, o.order_code]));
  const sel = ctx.query.c && list.find((c) => c.id === ctx.query.c) ? ctx.query.c : (list.find((c) => !c.order_id) || list[0] || {}).id;
  ctx.render(h`<h1>Chat with us</h1><p class="muted">Ask a question or report an order issue. We reply here in the app.</p>
  <div class="grid" style="grid-template-columns:minmax(0,1fr)"><div class="card convs" style="padding:0">${list.map((c) => h`<a class="c ${c.id === sel ? 'active' : ''}" href="#/account/messages?c=${c.id}"><b class="${c.unread_for_customer ? 'unread' : ''}">${c.order_id ? 'Order ' + (code[c.order_id] || '') : 'General questions'}</b>${c.unread_for_customer ? h` <span class="pill">${c.unread_for_customer} new</span>` : ''}</a>`)}</div>
  <div id="chat"></div></div>`);
  if (sel) { const stop = await mountChat($('#chat', ctx.view), sel); ctx.onLeave(stop); }
}

// ---------- profile ----------
const REQ_LABEL = { access: 'See my data', correction: 'Correct my data', deletion: 'Delete my data' };
export async function profile(ctx) {
  const c = state.customer;
  const [loy, reqs] = await Promise.all([sb.rpc('my_loyalty'), sb.from('privacy_requests').select('*').eq('customer_id', c.id).order('created_at', { ascending: false })]);
  const l = loy.data;
  ctx.render(h`<h1>My profile</h1>
  <div class="grid g2"><div class="card"><h3>${c.name}</h3><p class="small muted">Customer ID ${c.customer_code}</p>
    <p>Email: ${c.email}<br>Phone: ${c.phone || 'not set'}<br>Delivery area: ${c.default_delivery_place || 'not set'}<br>Account: ${c.account_status === 'active' ? 'Active' : 'Disabled'}${state.isStaff ? ` · Role: ${ROLE_LABEL[state.role]}` : ''}</p>
    ${l ? h`<p>Loyalty level: <b>${l.level}</b>${l.orders_to_next ? ` · ${l.orders_to_next} more completed order(s) to reach ${l.next_level}` : ''}</p>` : ''}
    <a class="btn" href="#/account/profile/edit">Edit profile</a></div>
  <div class="card"><h3>Menu</h3><div class="grid" style="gap:6px"><a href="#/account/orders">My orders</a><a href="#/account/notifications">Notifications</a><a href="#/account/messages">Chat with us</a>
    <a href="#/help">Help and questions</a><a href="#/terms">Terms of use</a><a href="#/privacy">Privacy notice</a>${state.isStaff ? h`<a href="#/admin">Staff area</a>` : ''}
    <button class="btn ghost sm" id="out" style="margin-top:8px">Sign out</button></div></div></div>
  <div class="card" style="margin-top:14px"><h3>Privacy requests</h3><p class="small muted">Ask to see, correct or delete your data. The business will reply here.</p>
    <form id="pf" class="field-row"><div><label for="pt">What do you need?</label><select id="pt">${Object.entries(REQ_LABEL).map(([k, v]) => `<option value="${k}">${v}</option>`).joinRaw()}</select></div>
    <div><label for="pd">Details</label><input id="pd" placeholder="Tell us more (optional)"></div><div style="align-self:end"><button class="btn navy" type="submit">Send request</button></div></form>
    ${(reqs.data || []).length ? h`<div class="tablewrap" style="margin-top:10px"><table><thead><tr><th>Date</th><th>Request</th><th>Status</th><th>Reply</th></tr></thead><tbody>${reqs.data.map((r) => h`<tr><td>${fmtDate(r.created_at)}</td><td>${REQ_LABEL[r.type]}</td><td>${r.status.replace('_', ' ')}</td><td>${r.response_note || ''}</td></tr>`)}</tbody></table></div>` : ''}</div>`);
  $('#out').addEventListener('click', signOutFlow);
  $('#pf').addEventListener('submit', async (e) => {
    e.preventDefault();
    await guard($('button', e.target), async () => {
      const { error } = await sb.from('privacy_requests').insert({ customer_id: c.id, type: $('#pt').value, details: $('#pd').value.trim() || null });
      if (error) throw error; toast('Your request has been sent.', 'success'); profile(ctx);
    });
  });
}

export async function profileEdit(ctx) {
  const c = state.customer;
  ctx.render(h`<div class="narrow"><p><a href="#/account">&larr; Profile</a></p><h1>Edit profile</h1><form class="card" id="f">
    <label for="nm">Full name</label><input id="nm" required value="${c.name}">
    <label for="ph">Phone number</label><input id="ph" type="tel" required value="${c.phone || ''}" pattern="[0-9+ ]{9,16}">
    <label for="em">Email (you sign in with this)</label><input id="em" value="${c.email}" disabled>
    <label for="dp">Delivery area</label><input id="dp" value="${c.default_delivery_place || ''}">
    <label for="ty">Ordering as</label><select id="ty"><option value="individual" ${c.type === 'individual' ? 'selected' : ''}>An individual</option><option value="business" ${c.type === 'business' ? 'selected' : ''}>A business</option></select>
    <div id="bz" ${c.type === 'business' ? '' : 'hidden'}><label for="bn">Business name</label><input id="bn" value="${c.business_name || ''}"></div>
    <p class="err" id="msg"></p><button class="btn" type="submit">Save changes</button></form>
    <form class="card" id="pw" style="margin-top:14px"><h3>Change password</h3><label for="p1">New password (at least 8 characters)</label><input id="p1" type="password" minlength="8" autocomplete="new-password">
    <button class="btn navy" type="submit" style="margin-top:10px">Change password</button></form></div>`);
  $('#ty').addEventListener('change', (e) => { $('#bz').hidden = e.target.value !== 'business'; });
  $('#f').addEventListener('submit', async (e) => {
    e.preventDefault();
    await guard($('button', e.target), async () => {
      const { data, error } = await sb.from('customers').update({ name: $('#nm').value.trim(), phone: $('#ph').value.trim(), default_delivery_place: $('#dp').value.trim() || null, type: $('#ty').value, business_name: $('#bn').value.trim() || null }).eq('id', c.id).select().single();
      if (error) throw error; Object.assign(state.customer, data); toast('Profile saved.', 'success'); go('/account');
    });
  });
  $('#pw').addEventListener('submit', async (e) => {
    e.preventDefault(); if (!$('#p1').value) return;
    await guard($('button', e.target), async () => { const { error } = await sb.auth.updateUser({ password: $('#p1').value }); if (error) throw error; $('#p1').value = ''; toast('Password changed.', 'success'); });
  });
}
