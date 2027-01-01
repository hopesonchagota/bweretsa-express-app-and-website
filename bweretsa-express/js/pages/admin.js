// Staff area, part 1: sign-in, dashboard, orders, products, categories, pricing, customers, reports, staff, settings, privacy.
import { sb, state, h, raw, esc, $, $$, on, go, mwk, num, fmtDate, fmtDateTime, isoDate, nextSaturday, toast, guard, confirmBox, modal, errMsg, can, isAdminRole,
  STATUSES, STATUS_LABEL, PAY_LABEL, UNITS, AVAIL_LABEL, ROLE_LABEL, statusBadge, uploadPublic, removePublicFile, downloadCSV, fetchAll, debounce } from '../lib.js?v=35';
import { setting, marketName, introVideo } from '../data.js?v=35';
import { itemsTable, feeBreakdown, timeline, payInfo, loadOrderBundle, trackBar } from './shared.js?v=35';
import { friendly } from './public.js?v=35';
import { mountChat } from '../chat.js?v=35';
import { mergeCatalogue } from '../catalog.js?v=35';
import { apiUrl } from '../config.js?v=35';

const note = (m) => h`<p class="small muted">${m}</p>`;
const cName = (map, id) => (map[id] ? map[id].name : '(deleted customer)');
async function customerMap(ids) {
  ids = [...new Set(ids.filter(Boolean))];
  if (!ids.length) return {};
  const { data } = await sb.from('customers').select('id,name,phone,customer_code,email').in('id', ids);
  return Object.fromEntries((data || []).map((c) => [c.id, c]));
}

// ---------- staff sign-in (separate from the customer sign-in) ----------
export async function adminLogin(ctx) {
  const next = ctx.query.next && ctx.query.next.startsWith('/admin') ? ctx.query.next : '/admin';
  if (state.session && state.isStaff) { go(next); return; }
  ctx.render(h`<div class="narrow"><h1>Admin &amp; Staff sign in</h1><p class="muted">For the business owner (admin) and staff only. Customers sign in on the regular <a href="#/login">customer sign-in page</a>.</p><form class="card" id="f">
    <label for="em">Admin / staff email</label><input id="em" type="email" autocomplete="email" required>
    <label for="pw">Password</label><input id="pw" type="password" autocomplete="current-password" required>
    <p class="err" id="msg" role="alert"></p><button class="btn navy block" type="submit">Sign in to Admin panel</button>
    <p class="small"><a href="#/forgot">Forgot your password?</a></p></form><p class="center small"><a href="#/">Back to the website</a></p></div>`);
  $('#f', ctx.view).addEventListener('submit', async (e) => {
    e.preventDefault();
    await guard($('button', e.target), async () => {
      const { data, error } = await sb.auth.signInWithPassword({ email: $('#em').value.trim(), password: $('#pw').value });
      if (error) { $('#msg').textContent = friendly(error); return; }
      const { data: c } = await sb.from('customers').select('role,account_status').eq('user_id', data.user.id).maybeSingle();
      if (!c || c.account_status !== 'active' || c.role === 'customer') {
        await sb.auth.signOut();
        $('#msg').textContent = 'This account is currently set as a customer. In Supabase → SQL Editor, set role = \'owner\' for this email in public.customers to unlock the Admin panel.';
        return;
      }
      go(next);
    });
  });
}

// ---------- dashboard ----------
export async function dashboard(ctx) {
  const today = isoDate();
  const monday = new Date(); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const from = isoDate(monday);
  const [pend, prog, week, recent, mailStat] = await Promise.all([
    sb.from('orders').select('id,whatsapp_received', { count: 'exact' }).eq('status', 'new'),
    sb.from('orders').select('id', { count: 'exact', head: true }).in('status', ['confirmed', 'bought', 'on_the_way']),
    sb.from('orders').select('status,total_service_fee').gte('delivery_date', from).lte('delivery_date', today === from ? today : isoDate(new Date(monday.getTime() + 6 * 864e5))),
    sb.from('orders').select('*').order('created_at', { ascending: false }).limit(8),
    fetch(apiUrl('/api/email-status')).then(async (r) => (r.ok ? await r.json() : { serverMissing: r.status === 404, httpError: r.status })).catch(() => ({ serverMissing: true })),
  ]);
  const pending = pend.data || [], wk = week.data || [], rec = recent.data || [];
  const serverMissing = Boolean(mailStat?.serverMissing);
  const emailReady = !serverMissing && !mailStat?.httpError && mailStat?.configured === true;
  const emailProvider = mailStat?.provider ? (mailStat.provider === 'brevo' ? 'Brevo' : 'Resend') : null;
  const lastMail = mailStat?.last || null;
  const cm = await customerMap(rec.map((o) => o.customer_id));
  const revenue = wk.filter((o) => ['delivered', 'paid'].includes(o.status)).reduce((s, o) => s + Number(o.total_service_fee), 0);
  ctx.render(h`<h1>Dashboard</h1><p class="muted">Signed in as <b>${state.customer.name}</b> (${ROLE_LABEL[state.role]})</p>
  ${serverMissing
    ? h`<div class="notice" style="margin-bottom:14px;border-left:4px solid var(--red)"><b>Email server is not running on this website address.</b> This site looks like a <b>Static Site</b>, so automatic emails cannot send from here. On Render, deploy this repo as a <b>Web Service</b> (Node, Start Command: <code>node server.js</code>) with your <code>BREVO_API_KEY</code> env var.</div>`
    : !emailReady
      ? h`<div class="notice" style="margin-bottom:14px;border-left:4px solid var(--orange)"><b>Customer &amp; order email alerts are not connected yet.</b> Add <code>BREVO_API_KEY</code> (free 300 emails/day to any customer) or <code>RESEND_API_KEY</code> to your server environment variables.</div>`
      : lastMail && !lastMail.ok
        ? h`<div class="notice" style="margin-bottom:14px;border-left:4px solid var(--red)"><b>Last email alert failed (${lastMail.status}):</b> ${lastMail.message} <button class="btn sm ghost" type="button" id="testEmailBtn" style="margin-left:8px">Send test email</button></div>`
        : h`<div class="card row between" style="margin-bottom:14px;padding:10px 14px"><span class="small">Email alerts (${emailProvider || 'Ready'}): <b>${lastMail?.ok ? 'Working (last email sent)' : 'Configured — tap Send test email'}</b>${emailProvider === 'Resend' ? ' · Note: Resend free tier only emails your own address without a domain; use Brevo for customer emails.' : ''}</span><button class="btn sm ghost" type="button" id="testEmailBtn">Send test email</button></div>`}
  <div class="grid g4"><div class="kpi"><b>${pending.length}</b><span>Pending orders</span></div><div class="kpi"><b>${pending.filter((o) => !o.whatsapp_received).length}</b><span>New orders to confirm</span></div>
    <div class="kpi"><b>${prog.count || 0}</b><span>In progress</span></div>
    ${can('settings') ? h`<div class="kpi"><b>${mwk(revenue)}</b><span>Service fees delivered this week</span></div>` : ''}</div>
  <div class="row between" style="margin-top:18px"><h2>Latest orders</h2><a href="#/admin/orders">All orders</a></div>
  <div class="tablewrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Status</th><th>For</th><th class="num">Fee</th></tr></thead><tbody>
    ${rec.map((o) => h`<tr class="click" data-o="${o.id}"><td><b>${o.order_code}</b>${o.status === 'new' && !o.whatsapp_received ? h` <span class="pill">New</span>` : ''}</td><td>${cName(cm, o.customer_id)}</td><td>${statusBadge(o.status)}</td><td>${fmtDate(o.delivery_date)}</td><td class="num">${mwk(o.total_service_fee)}</td></tr>`)}
    ${rec.length ? '' : h`<tr><td colspan="5" class="center muted">No orders yet.</td></tr>`}</tbody></table></div>
  <div class="grid g3" style="margin-top:18px">
    ${can('orders') ? h`<a class="card" href="#/admin/trip"><b>Trip planner</b><br><span class="small muted">Plan the next Saturday: shopping list and costs.</span></a>` : ''}
    ${can('products') ? h`<a class="card" href="#/admin/products"><b>Products</b><br><span class="small muted">Add, edit or archive products.</span></a>` : ''}
    ${can('messages') ? h`<a class="card" href="#/admin/messages"><b>Messages</b><br><span class="small muted">Reply to customer questions.</span></a>` : ''}</div>`);
  $('#testEmailBtn', ctx.view)?.addEventListener('click', (e) => guard(e.target, async () => {
    try {
      let token = state.session?.access_token || '';
      const sendTest = (tok) => fetch(apiUrl('/api/test-email'), {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + tok },
      });
      let res = await sendTest(token);
      if (res.status === 401 && sb) {
        const { data: sd } = await sb.auth.refreshSession().catch(() => ({ data: null }));
        if (sd?.session?.access_token) {
          state.session = sd.session;
          token = sd.session.access_token;
          res = await sendTest(token);
        }
      }
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.sent) {
        toast('Email failed: ' + (out.error || 'HTTP ' + res.status), 'error');
      } else {
        toast('Test email sent to ' + (out.to || 'your email') + '! Check Inbox and Spam.', 'success');
      }
    } catch (netErr) {
      toast('Could not reach email server. Check your internet and try again.', 'error');
      console.warn('Test email error:', netErr?.message || netErr);
    }
    dashboard(ctx);
  }));
  on(ctx.view, 'click', 'tr[data-o]', (e, tr) => go('/admin/orders/' + tr.dataset.o));
}

// ---------- orders ----------
export async function orders(ctx) {
  const q = ctx.query;
  const all = await fetchAll('orders', '*', (b) => b.order('created_at', { ascending: false }));
  const cm = await customerMap(all.map((o) => o.customer_id));
  const st = q.status || '', txt = (q.q || '').toLowerCase();
  const list = all.filter((o) => (!st || o.status === st) && (!txt || (o.order_code + ' ' + cName(cm, o.customer_id)).toLowerCase().includes(txt)) && (!q.from || o.delivery_date >= q.from) && (!q.to || o.delivery_date <= q.to));
  ctx.render(h`<div class="row between"><h1>Orders</h1><button class="btn" id="new">New order for a customer</button></div>
  <form id="ff" class="field-row card" style="margin-bottom:12px"><div><label for="fs">Status</label><select id="fs"><option value="">All</option>${[...STATUSES, 'paid'].map((s) => `<option value="${s}" ${s === st ? 'selected' : ''}>${STATUS_LABEL[s]}</option>`).joinRaw()}</select></div>
    <div><label for="fq">Search</label><input id="fq" value="${q.q || ''}" placeholder="Order code or customer"></div><div><label for="f1">Delivery from</label><input id="f1" type="date" value="${q.from || ''}"></div><div><label for="f2">to</label><input id="f2" type="date" value="${q.to || ''}"></div>
    <div style="align-self:end"><button class="btn navy" type="submit">Filter</button></div></form>
  <p class="small muted">${list.length} order${list.length === 1 ? '' : 's'}</p>
  <div class="tablewrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Status</th><th>For</th><th>Source</th><th class="num">Fee</th></tr></thead><tbody>
    ${list.slice(0, 300).map((o) => h`<tr class="click" data-o="${o.id}"><td><b>${o.order_code}</b>${o.status === 'new' && !o.whatsapp_received ? h` <span class="pill">New</span>` : ''}</td><td>${cName(cm, o.customer_id)}</td><td>${statusBadge(o.status)}</td><td>${fmtDate(o.delivery_date)}${o.urgent ? ' (urgent)' : ''}</td><td>${(o.markets || []).map(marketName).join(', ')}</td><td class="num">${mwk(o.total_service_fee)}</td></tr>`)}
    ${list.length ? '' : h`<tr><td colspan="6" class="center muted">No orders match.</td></tr>`}</tbody></table></div>
  <button class="btn ghost sm no-print" id="exp" style="margin-top:10px">Export to CSV</button>`);
  on(ctx.view, 'click', 'tr[data-o]', (e, tr) => go('/admin/orders/' + tr.dataset.o));
  $('#ff').addEventListener('submit', (e) => { e.preventDefault(); const p = new URLSearchParams(); [['status', '#fs'], ['q', '#fq'], ['from', '#f1'], ['to', '#f2']].forEach(([k, s]) => { if ($(s).value) p.set(k, $(s).value); }); go('/admin/orders?' + p); });
  $('#exp').addEventListener('click', () => downloadCSV('orders.csv', list.map((o) => ({ order: o.order_code, customer: cName(cm, o.customer_id), status: o.status, delivery_date: o.delivery_date, markets: (o.markets || []).join(' '), service_fee: o.total_service_fee, payment: o.payment_method, created: o.created_at }))));
  $('#new').addEventListener('click', () => newOrderModal(ctx));
}
async function newOrderModal(ctx) {
  const { data: custs } = await sb.from('customers').select('id,name,customer_code,phone').order('name');
  const m = modal('New order for a customer', h`<form id="nf"><label for="nc">Customer</label><select id="nc" required>${(custs || []).map((c) => `<option value="${c.id}">${esc(c.name)} (${esc(c.customer_code)})</option>`).joinRaw()}</select>
    <label>Buy at</label>${state.markets.map((mk) => `<label class="check"><input type="checkbox" name="mk" value="${esc(mk.key)}"> ${esc(mk.name)}</label>`).joinRaw()}
    <label for="ni">Items (one per line: name, quantity, unit)</label><textarea id="ni" required placeholder="Irish potatoes, 2, kg&#10;Onions, 1, kg"></textarea>
    <label for="np">Delivery place</label><input id="np" required><label for="nd">Date</label><input id="nd" type="date" value="${nextSaturday()}" required>
    <p class="err" id="nm"></p><button class="btn" type="submit">Create order</button></form>`, { wide: false });
  $('#nf', m.el).addEventListener('submit', async (e) => {
    e.preventDefault();
    await guard($('button', e.target), async () => {
      const markets = $$('input[name=mk]:checked', m.el).map((i) => i.value);
      const lines = $('#ni').value.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const [n, q, u] = l.split(',').map((s) => s.trim()); return { name: n, qty: Number(q) || 1, unit: u || 'piece' }; });
      const { data: o, error } = await sb.from('orders').insert({ customer_id: $('#nc').value, markets, delivery_place: $('#np').value.trim(), delivery_date: $('#nd').value, created_by: 'staff' }).select().single();
      if (error) throw error;
      const r = await sb.from('order_items').insert(lines.map((i) => ({ order_id: o.id, item_name: i.name, quantity: i.qty, unit: i.unit, market: markets[0] || null })));
      if (r.error) throw r.error;
      m.close(); toast('Order created.', 'success'); go('/admin/orders/' + o.id);
    });
  });
}

export async function orderDetail(ctx) {
  const b = await loadOrderBundle(ctx.params.id);
  const o = b.order;
  if (!o) { ctx.render(h`<div class="card"><p>Order not found.</p></div>`); return; }
  const [cm, notes] = await Promise.all([customerMap([o.customer_id]), sb.from('order_staff_notes').select('*').eq('order_id', o.id).order('created_at', { ascending: false })]);
  const c = cm[o.customer_id] || {};
  ctx.render(h`<p><a href="#/admin/orders">&larr; Orders</a></p>
  <div class="row between"><h1 style="margin:0">${o.order_code}</h1>${statusBadge(o.status)}</div>
  <p class="muted">${c.name ? h`<a href="#/admin/customers/${o.customer_id}">${c.name}</a>` : ''} &middot; ${c.phone || ''} &middot; ${o.collection_type === 'collection' ? 'Collection' : 'Delivery'}: ${o.delivery_place} on ${fmtDate(o.delivery_date)}${o.urgent ? ' (urgent)' : ''}<br>Placed ${fmtDateTime(o.created_at)} by ${o.created_by}</p>
  <div class="card no-print"><h3>Update status</h3><form id="sf"><div class="field-row">
    <div><label for="s">New status</label><select id="s">${STATUSES.map((s) => `<option value="${s}" ${s === o.status ? 'selected' : ''}>${STATUS_LABEL[s]}</option>`).joinRaw()}</select></div>
    <div><label for="msg">Message the customer will see</label><input id="msg" placeholder="e.g. Bought at Mitundu, on the way tomorrow"></div></div>
    <label for="int">Internal note (staff only, the customer never sees this)</label><input id="int" placeholder="e.g. Supplier note, change from the market">
    <label class="check"><input type="checkbox" id="rc" ${o.whatsapp_received ? 'checked' : ''}> Order received &amp; confirmed in app${o.whatsapp_received_at ? ' (' + fmtDateTime(o.whatsapp_received_at) + ')' : ''}</label>
    <button class="btn" type="submit">Save update</button></form></div>
  <div class="grid g2" style="margin-top:14px"><div><h3>Items</h3><div class="tablewrap"><table><thead><tr><th>Item</th><th class="num">Qty</th><th>Source</th><th class="num">Actual price (MWK)</th></tr></thead><tbody>
    ${b.items.map((i) => h`<tr><td>${i.item_name}${i.note ? h`<br><span class="small muted">${i.note}</span>` : ''}</td><td class="num">${num(i.quantity)} ${i.unit}</td><td>${marketName(i.market) || '-'}</td><td class="num"><input class="ap" data-i="${i.id}" type="number" min="0" step="50" value="${i.actual_price ?? ''}" style="width:110px"></td></tr>`)}</tbody></table></div>
    ${o.notes ? h`<p class="small"><b>Customer note:</b> ${o.notes}</p>` : ''}<button class="btn sm navy no-print" id="sp" style="margin-top:8px">Save prices</button></div>
  <div><h3>Fees</h3>${feeBreakdown(o)}<form id="ff" class="field-row no-print" style="margin-top:8px"><div><label for="dp">Discount %</label><input id="dp" type="number" min="0" max="100" value="${o.discount_percent ?? 0}"></div><div><label for="ex">Extra fee (MWK)</label><input id="ex" type="number" min="0" step="10" value="${o.extra_fee || 0}"></div><div style="align-self:end"><button class="btn sm navy" type="submit">Update fee</button></div></form>
    <h3 style="margin-top:14px">Payment</h3>${payInfo(o, b.payments)}
    ${b.payments.length ? '' : h`<form id="pf" class="field-row no-print"><div><label for="pm">Method</label><select id="pm">${Object.entries(PAY_LABEL).map(([k, v]) => `<option value="${k}" ${k === o.payment_method ? 'selected' : ''}>${v}</option>`).joinRaw()}</select></div><div><label for="pa">Amount received (MWK)</label><input id="pa" type="number" min="0" required value="${(Number(o.goods_cost_actual) || b.items.reduce((s, i) => s + (Number(i.actual_price) || 0), 0)) + Number(o.total_service_fee)}"></div><div><label for="pn">Reference note</label><input id="pn"></div><div style="align-self:end"><button class="btn sm" type="submit">Mark as paid</button></div></form>`}</div></div>
  <div class="grid g2" style="margin-top:14px"><div class="card"><h3>Status history</h3>${timeline(b.history)}</div>
    <div class="card"><h3>Internal notes</h3>${(notes.data || []).length ? (notes.data || []).map((n) => h`<p class="small"><b>${fmtDateTime(n.created_at)}</b><br>${n.note}</p>`) : note('No internal notes yet.')}</div></div>
  <div class="row no-print" style="margin:14px 0"><button class="btn ghost sm" onclick="window.print()">Print</button>${isAdminRole() ? h`<button class="btn danger sm" id="del">Delete order</button>` : ''}</div>
  ${can('messages') && b.conv ? h`<h3>Chat with the customer (negotiate fee &amp; confirm)</h3><div id="chat"></div>` : ''}`);
  if (can('messages') && b.conv) {
    const orderReplies = [
      "Order received! Let's agree on your service fee.",
      "For these goods, our halfway transport fee is MWK ",
      "That works for us — order confirmed!",
      "Sorry, one item is out of stock. Would you like a replacement?",
    ];
    const stop = await mountChat($('#chat', ctx.view), b.conv.id, { admin: true, quickReplies: orderReplies });
    ctx.onLeave(stop);
  }
  $('#sf').addEventListener('submit', async (e) => {
    e.preventDefault();
    await guard($('button', e.target), async () => {
      const nextStatus = $('#s').value;
      const nextMsg = $('#msg').value.trim();
      const { error } = await sb.rpc('update_order_status', { p_order: o.id, p_status: nextStatus, p_message: nextMsg || null, p_internal: $('#int').value.trim() || null, p_received: $('#rc').checked });
      if (error) throw error;
      let mailMsg = '';
      let mailType = 'success';
      try {
        let token = state.session?.access_token || '';
        const sendStatus = (tok) => fetch(apiUrl('/api/notify-status'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
          body: JSON.stringify({ orderId: o.id, status: nextStatus, message: nextMsg }),
        });
        let res = await sendStatus(token);
        if (res.status === 401 && sb) {
          const { data: sd } = await sb.auth.refreshSession().catch(() => ({ data: null }));
          if (sd?.session?.access_token) {
            state.session = sd.session;
            res = await sendStatus(sd.session.access_token);
          }
        }
        if (res.status === 404) {
          mailMsg = ' (Email server not running on this hosting site — switch Render to Web Service.)';
          mailType = 'error';
        } else {
          const out = await res.json().catch(() => ({}));
          if (out.sent) mailMsg = ' Email sent to customer!';
          else if (out.error) { mailMsg = ' (Email not sent: ' + out.error + ')'; mailType = 'error'; }
        }
      } catch {
        mailMsg = ' (Could not reach email server.)';
        mailType = 'error';
      }
      toast('Order updated.' + mailMsg, mailType);
      orderDetail(ctx);
    });
  });
  $('#sp').addEventListener('click', (e) => guard(e.target, async () => {
    for (const inp of $$('.ap', ctx.view)) {
      const v = inp.value === '' ? null : Number(inp.value);
      const { error } = await sb.from('order_items').update({ actual_price: v }).eq('id', inp.dataset.i); if (error) throw error;
    }
    const total = $$('.ap', ctx.view).reduce((s, i) => s + (Number(i.value) || 0), 0);
    await sb.from('orders').update({ goods_cost_actual: total || null }).eq('id', o.id);
    toast('Prices saved.', 'success'); orderDetail(ctx);
  }));
  $('#ff').addEventListener('submit', async (e) => {
    e.preventDefault();
    await guard($('button', e.target), async () => {
      const { error } = await sb.from('orders').update({ discount_percent: Number($('#dp').value) || 0, extra_fee: Number($('#ex').value) || 0 }).eq('id', o.id);
      if (error) throw error; toast('Fee updated.', 'success'); orderDetail(ctx);
    });
  });
  $('#pf')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    await guard($('button', e.target), async () => {
      const { error } = await sb.rpc('mark_paid', { p_order: o.id, p_method: $('#pm').value, p_amount: Number($('#pa').value), p_note: $('#pn').value.trim() || null });
      if (error) throw error; toast('Payment recorded.', 'success'); orderDetail(ctx);
    });
  });
  $('#del')?.addEventListener('click', async () => {
    if (!(await confirmBox('Delete this order for good? This cannot be undone.', 'Delete'))) return;
    const { error } = await sb.from('orders').delete().eq('id', o.id); if (error) return toast(error.message, 'error');
    toast('Order deleted.'); go('/admin/orders');
  });
}

// ---------- products ----------
export async function products(ctx) {
  const [p, c] = await Promise.all([fetchAll('products', '*', (b) => b.order('name')), sb.from('categories').select('*').order('sort')]);
  const merged = mergeCatalogue(c.data || [], p);
  const cats = Object.fromEntries(merged.categories.map((x) => [x.id, x.name]));
  const showArch = ctx.query.a === '1', cf = ctx.query.c || '', txt = (ctx.query.q || '').toLowerCase();
  const baseList = showArch ? [...merged.products, ...p.filter((x) => !x.active)] : merged.products;
  const list = baseList.filter((x) => (showArch || x.active) && (!cf || x.category_id === cf) && (!txt || x.name.toLowerCase().includes(txt)));
  ctx.render(h`<div class="row between"><h1>Products</h1><a class="btn" href="#/admin/products/new">Add product</a></div>
  <form id="ff" class="field-row card" style="margin-bottom:12px"><div><label for="fq">Search</label><input id="fq" value="${ctx.query.q || ''}"></div>
    <div><label for="fc">Category</label><select id="fc"><option value="">All</option>${merged.categories.map((x) => `<option value="${x.id}" ${x.id === cf ? 'selected' : ''}>${esc(x.name)}</option>`).joinRaw()}</select></div>
    <label class="check" style="align-self:end"><input type="checkbox" id="fa" ${showArch ? 'checked' : ''}> Show archived</label><div style="align-self:end"><button class="btn navy" type="submit">Filter</button></div></form>
  <div class="tablewrap"><table><thead><tr><th></th><th>Product</th><th>Category</th><th>Availability</th><th>Status</th><th></th></tr></thead><tbody>
    ${list.map((x) => h`<tr><td>${x.image_url ? h`<img src="${x.image_url}" alt="" width="44" height="44" style="object-fit:cover;border-radius:8px">` : ''}</td><td><b>${x.name}</b><br><span class="small muted">${x.unit || ''} ${x.market ? '· ' + marketName(x.market) : ''}</span></td><td>${cats[x.category_id] || '-'}</td><td><span class="badge av-${x.availability}">${AVAIL_LABEL[x.availability]}</span></td><td>${x.is_catalog ? 'Built-in' : (x.active ? 'Active' : 'Archived')}</td>
    <td class="row">${x.is_catalog ? h`<span class="small muted">Shown in Shop</span>` : h`<a class="btn sm ghost" href="#/admin/products/${x.id}">Edit</a><button class="btn sm ghost" data-arch="${x.id}" data-on="${x.active}">${x.active ? 'Archive' : 'Restore'}</button>`}</td></tr>`)}
    ${list.length ? '' : h`<tr><td colspan="6" class="center muted">No products yet. Tap Add product.</td></tr>`}</tbody></table></div>`);
  $('#ff').addEventListener('submit', (e) => { e.preventDefault(); const q = new URLSearchParams(); if ($('#fq').value) q.set('q', $('#fq').value); if ($('#fc').value) q.set('c', $('#fc').value); if ($('#fa').checked) q.set('a', '1'); go('/admin/products?' + q); });
  on(ctx.view, 'click', '[data-arch]', async (e, b) => {
    const on_ = b.dataset.on === 'true';
    if (on_ && !(await confirmBox('Archive this product? It disappears from the catalogue but stays in old orders.', 'Archive'))) return;
    const { error } = await sb.from('products').update({ active: !on_ }).eq('id', b.dataset.arch); if (error) return toast(error.message, 'error');
    toast(on_ ? 'Product archived.' : 'Product restored.', 'success'); products(ctx);
  });
}

export async function productForm(ctx) {
  const id = ctx.params.id;
  const isNew = !id || id === 'new';
  const [c, pr, pi] = await Promise.all([
    sb.from('categories').select('*').order('sort'),
    isNew ? { data: null } : sb.from('products').select('*').eq('id', id).maybeSingle(),
    isNew || !isAdminRole() ? { data: null } : sb.from('product_internal').select('*').eq('product_id', id).maybeSingle(),
  ]);
  const p = pr.data || { active: true, availability: 'available', unit: 'kg' }, inn = pi.data || {};
  if (!isNew && !pr.data) { ctx.render(h`<div class="card"><p>Product not found.</p></div>`); return; }
  ctx.render(h`<p><a href="#/admin/products">&larr; Products</a></p><h1>${isNew ? 'Add product' : 'Edit product'}</h1>
  <form id="f" class="grid g2"><div class="card"><label for="nm">Product name</label><input id="nm" required value="${p.name || ''}">
    <label for="ct">Category</label><select id="ct"><option value="">No category</option>${(c.data || []).map((x) => `<option value="${x.id}" ${x.id === p.category_id ? 'selected' : ''}>${esc(x.name)}</option>`).joinRaw()}</select>
    <label for="ds">Description (customers see this)</label><textarea id="ds">${p.description || ''}</textarea>
    <div class="field-row"><div><label for="un">Unit or pack size</label><input id="un" list="units" value="${p.unit || ''}"><datalist id="units">${UNITS.map((u) => `<option>${u}</option>`).joinRaw()}</datalist></div>
    <div><label for="mk">Bought at</label><select id="mk"><option value="">Not set</option>${state.markets.map((m) => `<option value="${esc(m.key)}" ${m.key === p.market ? 'selected' : ''}>${esc(m.name)}</option>`).joinRaw()}</select></div></div>
    <div class="field-row"><div><label for="av">Availability</label><select id="av">${Object.entries(AVAIL_LABEL).map(([k, v]) => `<option value="${k}" ${k === p.availability ? 'selected' : ''}>${v}</option>`).joinRaw()}</select></div>
    <div><label for="gp">Guide price shown to customers (optional, MWK)</label><input id="gp" type="number" min="0" step="10" value="${p.guide_price ?? ''}"></div></div>
    <label class="check"><input type="checkbox" id="ac" ${p.active ? 'checked' : ''}> Active (visible in the catalogue)</label></div>
  <div><div class="card"><label for="im">Product photo</label>${p.image_url ? h`<img class="thumb" src="${p.image_url}" alt="" id="prev">` : h`<img class="thumb" id="prev" alt="" hidden>`}<input id="im" type="file" accept="image/*"><p class="small muted">Photos are shrunk automatically to save data.</p></div>
    ${isAdminRole() ? h`<div class="card" style="margin-top:14px;border-color:var(--orange)"><h3>Internal only</h3><p class="small muted">Customers never see these fields.</p>
      <label for="bp">Buying price (MWK)</label><input id="bp" type="number" min="0" step="10" value="${inn.buying_price ?? ''}"><label for="sn">Supplier note</label><textarea id="sn">${inn.supplier_note || ''}</textarea><label for="mn">Margin note</label><input id="mn" value="${inn.margin_note || ''}"></div>` : ''}
    <p class="err" id="msg"></p><button class="btn block" type="submit" style="margin-top:12px">Save product</button></div></form>`);
  $('#im').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) { $('#prev').src = URL.createObjectURL(f); $('#prev').hidden = false; } });
  $('#f').addEventListener('submit', async (e) => {
    e.preventDefault();
    await guard($('button[type=submit]', e.target), async () => {
      let image_url = p.image_url || null;
      const f = $('#im').files[0];
      if (f) { image_url = await uploadPublic('products', f); if (p.image_url) await removePublicFile(p.image_url); }
      const row = { name: $('#nm').value.trim(), category_id: $('#ct').value || null, description: $('#ds').value.trim() || null, unit: $('#un').value.trim() || null, market: $('#mk').value || null, availability: $('#av').value, guide_price: $('#gp').value === '' ? null : Number($('#gp').value), active: $('#ac').checked, image_url, updated_at: new Date().toISOString() };
      const r = isNew ? await sb.from('products').insert(row).select().single() : await sb.from('products').update(row).eq('id', id).select().single();
      if (r.error) throw r.error;
      if (isAdminRole()) {
        const ir = await sb.from('product_internal').upsert({ product_id: r.data.id, buying_price: $('#bp').value === '' ? null : Number($('#bp').value), supplier_note: $('#sn').value.trim() || null, margin_note: $('#mn').value.trim() || null, updated_by: state.session.user.id, updated_at: new Date().toISOString() }, { onConflict: 'product_id' });
        if (ir.error) throw ir.error;
      }
      toast('Product saved.', 'success'); go('/admin/products');
    });
  });
}

export async function categories(ctx) {
  const { data } = await sb.from('categories').select('*').order('sort');
  const merged = mergeCatalogue(data || [], []);
  const list = merged.categories;
  ctx.render(h`<div class="row between"><h1>Categories</h1><button class="btn" id="add">Add category</button></div>
  <div class="tablewrap"><table><thead><tr><th></th><th>Name</th><th>Order</th><th>Status</th><th></th></tr></thead><tbody>
    ${list.map((x) => h`<tr><td>${x.image_url ? h`<img src="${x.image_url}" alt="" width="44" height="44" style="object-fit:cover;border-radius:8px">` : ''}</td><td><b>${x.name}</b></td><td>${x.sort}</td><td>${x.is_catalog ? 'Built-in' : (x.active ? 'Active' : 'Archived')}</td><td class="row">${x.is_catalog ? h`<span class="small muted">Shown in Shop</span>` : h`<button class="btn sm ghost" data-e="${x.id}">Edit</button><button class="btn sm ghost" data-t="${x.id}" data-on="${x.active}">${x.active ? 'Archive' : 'Restore'}</button>`}</td></tr>`)}</tbody></table></div>`);
  const edit = (x) => {
    const m = modal(x ? 'Edit category' : 'Add category', h`<form id="cf"><label for="cn">Name</label><input id="cn" required value="${x?.name || ''}"><label for="co">Order (smaller shows first)</label><input id="co" type="number" value="${x?.sort ?? list.length + 1}"><label for="ci">Picture (optional)</label><input id="ci" type="file" accept="image/*"><p class="err" id="cm"></p><button class="btn" type="submit">Save</button></form>`);
    $('#cf', m.el).addEventListener('submit', async (e) => {
      e.preventDefault();
      await guard($('button', e.target), async () => {
        let image_url = x?.image_url || null; const f = $('#ci').files[0];
        if (f) { image_url = await uploadPublic('categories', f); if (x?.image_url) await removePublicFile(x.image_url); }
        const row = { name: $('#cn').value.trim(), sort: Number($('#co').value) || 0, image_url };
        const r = x ? await sb.from('categories').update(row).eq('id', x.id) : await sb.from('categories').insert(row);
        if (r.error) throw r.error; m.close(); toast('Category saved.', 'success'); categories(ctx);
      });
    });
  };
  $('#add').addEventListener('click', () => edit(null));
  on(ctx.view, 'click', '[data-e]', (e, b) => edit(list.find((x) => x.id === b.dataset.e)));
  on(ctx.view, 'click', '[data-t]', async (e, b) => { const r = await sb.from('categories').update({ active: b.dataset.on !== 'true' }).eq('id', b.dataset.t); if (r.error) return toast(r.error.message, 'error'); categories(ctx); });
}

// ---------- internal pricing (owner and manager only, never shown to customers) ----------
export async function pricing(ctx) {
  const [p, i] = await Promise.all([fetchAll('products', '*', (b) => b.order('name')), fetchAll('product_internal')]);
  const inn = Object.fromEntries(i.map((x) => [x.product_id, x]));
  ctx.render(h`<h1>Internal pricing</h1><div class="notice">Buying prices and supplier notes are for staff only. Customers never see them.</div>
  <div class="tablewrap" style="margin-top:12px"><table><thead><tr><th>Product</th><th class="num">Guide price (customers see)</th><th>Buying price (MWK)</th><th>Supplier note</th><th>Margin note</th><th></th></tr></thead><tbody>
    ${p.map((x) => h`<tr data-p="${x.id}"><td><b>${x.name}</b><br><span class="small muted">${x.active ? '' : 'Archived'}</span></td><td class="num">${x.guide_price != null ? mwk(x.guide_price) : '-'}</td>
      <td><input class="bp" type="number" min="0" step="10" value="${inn[x.id]?.buying_price ?? ''}" style="width:110px"></td><td><input class="sn" value="${inn[x.id]?.supplier_note || ''}"></td><td><input class="mn" value="${inn[x.id]?.margin_note || ''}"></td>
      <td><button class="btn sm navy" data-save>Save</button></td></tr>`)}</tbody></table></div>`);
  on(ctx.view, 'click', '[data-save]', (e, b) => guard(b, async () => {
    const tr = b.closest('tr'); const bp = $('.bp', tr).value;
    const { error } = await sb.from('product_internal').upsert({ product_id: tr.dataset.p, buying_price: bp === '' ? null : Number(bp), supplier_note: $('.sn', tr).value.trim() || null, margin_note: $('.mn', tr).value.trim() || null, updated_by: state.session.user.id, updated_at: new Date().toISOString() }, { onConflict: 'product_id' });
    if (error) throw error; toast('Saved.', 'success');
  }));
}

// ---------- customers ----------
export async function customers(ctx) {
  const [cs, stats] = await Promise.all([fetchAll('customers', '*', (b) => b.order('name')), sb.rpc('customer_stats')]);
  if (stats.error) throw stats.error;
  const st = Object.fromEntries((stats.data || []).map((s) => [s.customer_id, s]));
  const q = (ctx.query.q || '').toLowerCase();
  const list = cs.filter((c) => !q || (c.name + ' ' + (c.email || '') + ' ' + (c.phone || '') + ' ' + c.customer_code).toLowerCase().includes(q));
  const { levelInfo } = await import('../data.js?v=35');
  ctx.render(h`<div class="row between"><h1>Customers</h1><button class="btn ghost" id="exp">Export to CSV</button></div>
  <form id="sf" class="row" style="margin-bottom:12px"><input id="q" value="${ctx.query.q || ''}" placeholder="Search name, email, phone or ID" style="flex:1;min-width:200px"><button class="btn navy" type="submit">Search</button></form>
  <div class="tablewrap"><table><thead><tr><th>ID</th><th>Name</th><th>Contact</th><th class="num">Orders</th><th>Level</th><th>Last order</th><th>Status</th></tr></thead><tbody>
    ${list.map((c) => { const s = st[c.id] || {}; const l = levelInfo(Number(s.completed_window) || 0, c.loyalty_override); return h`<tr class="click" data-c="${c.id}"><td>${c.customer_code}</td><td><b>${c.name}</b>${c.role !== 'customer' ? h` <span class="pill">${ROLE_LABEL[c.role]}</span>` : ''}${c.type === 'business' ? h`<br><span class="small muted">${c.business_name || 'Business'}</span>` : ''}</td><td class="small">${c.phone || ''}<br>${c.email || ''}</td><td class="num">${s.orders_total || 0}</td><td>${l.level} (${l.discount}%)</td><td>${s.last_order ? fmtDate(s.last_order) : '-'}</td><td>${c.account_status === 'active' ? 'Active' : 'Disabled'}</td></tr>`; })}</tbody></table></div>`);
  on(ctx.view, 'click', 'tr[data-c]', (e, tr) => go('/admin/customers/' + tr.dataset.c));
  $('#sf').addEventListener('submit', (e) => { e.preventDefault(); go('/admin/customers?q=' + encodeURIComponent($('#q').value)); });
  $('#exp').addEventListener('click', () => downloadCSV('customers.csv', list.map((c) => ({ id: c.customer_code, name: c.name, email: c.email, phone: c.phone, type: c.type, business: c.business_name, area: c.default_delivery_place, status: c.account_status, joined: c.created_at }))));
}

export async function customerProfile(ctx) {
  const id = ctx.params.id;
  const [cr, ords, nts] = await Promise.all([sb.from('customers').select('*').eq('id', id).maybeSingle(), sb.from('orders').select('*').eq('customer_id', id).order('created_at', { ascending: false }), sb.from('customer_notes').select('*').eq('customer_id', id).order('created_at', { ascending: false })]);
  const c = cr.data;
  if (!c) { ctx.render(h`<div class="card"><p>Customer not found.</p></div>`); return; }
  sb.rpc('log_event', { p_action: 'view_customer', p_details: c.customer_code }).then(() => {}, () => {});
  const adm = isAdminRole();
  ctx.render(h`<p><a href="#/admin/customers">&larr; Customers</a></p><h1>${c.name} <span class="small muted">${c.customer_code}</span></h1>
  <div class="grid g2"><div class="card"><p>Email: ${c.email || '-'}<br>Phone: ${c.phone || '-'}<br>Delivery area: ${c.default_delivery_place || '-'}<br>Type: ${c.type}${c.business_name ? ' (' + c.business_name + ')' : ''}<br>Joined ${fmtDate(c.created_at)}<br>Role: ${ROLE_LABEL[c.role]}</p>
    ${adm ? h`<form id="ef" class="field-row"><div><label for="en">Name</label><input id="en" value="${c.name}"></div><div><label for="ep">Phone</label><input id="ep" value="${c.phone || ''}"></div><div><label for="el">Loyalty discount override %</label><input id="el" type="number" min="0" max="100" value="${c.loyalty_override ?? ''}" placeholder="automatic"></div><div style="align-self:end"><button class="btn sm navy" type="submit">Save</button></div></form>
      <p style="margin-top:10px"><button class="btn sm ${c.account_status === 'active' ? 'danger' : ''}" id="tg">${c.account_status === 'active' ? 'Disable this account' : 'Enable this account'}</button> <button class="btn sm ghost" id="mg">Merge into another customer</button></p>` : ''}</div>
  <div class="card"><h3>Staff notes</h3><p class="small muted">Only staff can see these.</p><form id="nf" class="row"><input id="nn" placeholder="Add a note" style="flex:1;min-width:160px"><button class="btn sm navy" type="submit">Add</button></form>
    ${(nts.data || []).map((n) => h`<p class="small"><b>${fmtDateTime(n.created_at)}</b><br>${n.note}</p>`)}</div></div>
  <h2 style="margin-top:18px">Orders</h2><div class="tablewrap"><table><thead><tr><th>Order</th><th>Status</th><th>For</th><th class="num">Fee</th></tr></thead><tbody>${(ords.data || []).map((o) => h`<tr class="click" data-o="${o.id}"><td>${o.order_code}</td><td>${statusBadge(o.status)}</td><td>${fmtDate(o.delivery_date)}</td><td class="num">${mwk(o.total_service_fee)}</td></tr>`)}${(ords.data || []).length ? '' : h`<tr><td colspan="4" class="center muted">No orders.</td></tr>`}</tbody></table></div>`);
  on(ctx.view, 'click', 'tr[data-o]', (e, tr) => go('/admin/orders/' + tr.dataset.o));
  $('#nf').addEventListener('submit', async (e) => { e.preventDefault(); const v = $('#nn').value.trim(); if (!v) return; const { error } = await sb.from('customer_notes').insert({ customer_id: id, note: v, created_by: state.session.user.id }); if (error) return toast(error.message, 'error'); customerProfile(ctx); });
  $('#ef')?.addEventListener('submit', async (e) => { e.preventDefault(); const { error } = await sb.from('customers').update({ name: $('#en').value.trim(), phone: $('#ep').value.trim(), loyalty_override: $('#el').value === '' ? null : Number($('#el').value) }).eq('id', id); if (error) return toast(error.message, 'error'); toast('Saved.', 'success'); customerProfile(ctx); });
  $('#tg')?.addEventListener('click', async () => {
    const next = c.account_status === 'active' ? 'disabled' : 'active';
    if (!(await confirmBox(next === 'disabled' ? 'Disable this account? The customer will not be able to place orders.' : 'Enable this account?', 'Yes'))) return;
    const { error } = await sb.from('customers').update({ account_status: next }).eq('id', id); if (error) return toast(error.message, 'error'); toast('Account ' + next + '.', 'success'); customerProfile(ctx);
  });
  $('#mg')?.addEventListener('click', async () => {
    const { data: others } = await sb.from('customers').select('id,name,customer_code').neq('id', id).order('name');
    const m = modal('Merge customer', h`<p>All orders, chats and ratings of <b>${c.name}</b> move to the customer you choose. Then ${c.name} is deleted. This cannot be undone.</p><form id="mf"><label for="mt">Move everything to</label><select id="mt">${(others || []).map((o) => `<option value="${o.id}">${esc(o.name)} (${esc(o.customer_code)})</option>`).joinRaw()}</select><button class="btn danger" type="submit" style="margin-top:10px">Merge</button></form>`);
    $('#mf', m.el).addEventListener('submit', async (e) => { e.preventDefault(); const { error } = await sb.rpc('merge_customers', { p_from: id, p_to: $('#mt').value }); if (error) return toast(error.message, 'error'); m.close(); toast('Customers merged.', 'success'); go('/admin/customers'); });
  });
}

// ---------- reports (owner and manager) ----------
export async function reports(ctx) {
  const today = isoDate();
  const preset = ctx.query.p || 'month';
  const d = new Date();
  let from = ctx.query.from, to = ctx.query.to || today;
  if (!from) { const x = new Date(); if (preset === 'week') x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); else if (preset === '90') x.setDate(x.getDate() - 90); else if (preset === 'all') x.setFullYear(2000); else x.setDate(1); from = isoDate(x); }
  const [ords, trips, custs, pop] = await Promise.all([
    fetchAll('orders', '*', (b) => b.gte('delivery_date', from).lte('delivery_date', to)),
    sb.from('trips').select('*').gte('trip_date', from).lte('trip_date', to),
    sb.from('customers').select('id,created_at').gte('created_at', from),
    sb.rpc('popular_items', { p_from: from, p_to: to, p_market: null }),
  ]);
  const ok = ords.filter((o) => o.status !== 'cancelled'), done = ords.filter((o) => ['delivered', 'paid'].includes(o.status));
  const revenue = done.reduce((s, o) => s + Number(o.total_service_fee), 0);
  const tr = trips.data || [];
  const transport = tr.reduce((s, t) => s + Number(t.actual_transport_cost ?? t.planned_transport_cost ?? 0), 0);
  const days = Number(setting('working_days_total', '21')) || 21;
  const other = tr.length * ((Number(setting('flyers_total_budget', '5000')) + Number(setting('bags_total_budget', '5000'))) / days);
  const byStatus = STATUSES.concat('paid').map((s) => [s, ords.filter((o) => o.status === s).length]);
  const mix = ['route1', 'route2', 'route3'].map((r) => [r, ok.filter((o) => o.route_type === r).length]);
  ctx.render(h`<h1>Reports</h1>
  <form id="rf" class="field-row card" style="margin-bottom:12px"><div><label for="pp">Period</label><select id="pp"><option value="week" ${preset === 'week' ? 'selected' : ''}>This week</option><option value="month" ${preset === 'month' ? 'selected' : ''}>This month</option><option value="90" ${preset === '90' ? 'selected' : ''}>Last 90 days</option><option value="all" ${preset === 'all' ? 'selected' : ''}>All time</option></select></div>
    <div><label for="rf1">From</label><input id="rf1" type="date" value="${from}"></div><div><label for="rf2">To</label><input id="rf2" type="date" value="${to}"></div><div style="align-self:end"><button class="btn navy" type="submit">Show</button></div></form>
  <div class="grid g4"><div class="kpi"><b>${ok.length}</b><span>Orders (not cancelled)</span></div><div class="kpi"><b>${done.length}</b><span>Delivered</span></div><div class="kpi"><b>${mwk(revenue)}</b><span>Service fees (delivered)</span></div><div class="kpi"><b>${(custs.data || []).length}</b><span>New customers</span></div>
    <div class="kpi"><b>${mwk(transport)}</b><span>Transport (saved trips)</span></div><div class="kpi"><b>${mwk(other)}</b><span>Flyers and bags</span></div><div class="kpi"><b>${mwk(revenue - transport - other)}</b><span>Estimated profit</span></div><div class="kpi"><b>${tr.length}</b><span>Trips saved</span></div></div>
  <p class="small muted">Transport comes from trips saved in the Trip planner. Save each Saturday's trip there to keep this report accurate.</p>
  <div class="grid g2" style="margin-top:14px"><div class="card"><h3>Orders by status</h3>${byStatus.map(([s, n]) => h`<div class="row between"><span>${STATUS_LABEL[s]}</span><b>${n}</b></div>`)}</div>
    <div class="card"><h3>Routes used</h3>${mix.map(([r, n]) => h`<div class="row between"><span>${r === 'route1' ? 'Mitundu only' : r === 'route2' ? 'Town only' : 'Full Saturday'}</span><b>${n}</b></div>`)}</div></div>
  <h2 style="margin-top:18px">Most requested items</h2><div class="tablewrap"><table><thead><tr><th>#</th><th>Item</th><th class="num">Orders</th><th class="num">Total quantity</th></tr></thead><tbody>
    ${(pop.data || []).slice(0, 15).map((x, i) => h`<tr><td>${i + 1}</td><td>${x.name}</td><td class="num">${x.orders_count}</td><td class="num">${num(x.total_qty)} ${x.main_unit || ''}</td></tr>`)}${(pop.data || []).length ? '' : h`<tr><td colspan="4" class="center muted">No orders in this period.</td></tr>`}</tbody></table></div>
  <div class="row" style="margin-top:12px"><button class="btn ghost sm" id="e1">Export orders CSV</button><button class="btn ghost sm" id="e2">Export popular items CSV</button></div>`);
  $('#rf').addEventListener('submit', (e) => { e.preventDefault(); go(`/admin/reports?p=${$('#pp').value}&from=${$('#rf1').value}&to=${$('#rf2').value}`); });
  $('#pp').addEventListener('change', () => go('/admin/reports?p=' + $('#pp').value));
  $('#e1').addEventListener('click', () => downloadCSV('orders-report.csv', ords.map((o) => ({ order: o.order_code, status: o.status, delivery_date: o.delivery_date, route: o.route_type, service_fee: o.total_service_fee }))));
  $('#e2').addEventListener('click', () => downloadCSV('popular-items.csv', pop.data || []));
}

// ---------- staff accounts (owner only) ----------
export async function staff(ctx) {
  const { data } = await sb.from('customers').select('*').neq('role', 'customer').order('name');
  const list = data || [];
  ctx.render(h`<h1>Staff accounts</h1><div class="notice">Staff must first create an ordinary account on the website. Then the owner gives them a role here.</div>
  <div class="tablewrap" style="margin:12px 0"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody>
    ${list.map((s) => h`<tr><td><b>${s.name}</b></td><td>${s.email}</td><td>${ROLE_LABEL[s.role]}</td><td>${s.account_status}</td><td class="row"><button class="btn sm ghost" data-role="${s.email}">Change role</button><button class="btn sm ghost" data-rm="${s.email}">Remove staff access</button></td></tr>`)}</tbody></table></div>
  <form id="f" class="card field-row"><div><label for="se">Staff member's email</label><input id="se" type="email" required></div><div><label for="sr">Role</label><select id="sr">${['manager', 'order_staff', 'catalogue_staff', 'owner'].map((r) => `<option value="${r}">${ROLE_LABEL[r]}</option>`).joinRaw()}</select></div><div style="align-self:end"><button class="btn" type="submit">Give access</button></div></form>
  <div class="card" style="margin-top:12px"><h3>What each role can do</h3><ul class="small"><li><b>Owner:</b> everything.</li><li><b>Manager:</b> everything except staff accounts and the audit log.</li><li><b>Order staff:</b> orders, messages and customers.</li><li><b>Catalogue staff:</b> products and categories only.</li></ul></div>`);
  const setRole = async (email, role) => { const { error } = await sb.rpc('set_staff_role', { p_email: email, p_role: role }); if (error) return toast(error.message, 'error'); toast('Saved.', 'success'); staff(ctx); };
  $('#f').addEventListener('submit', (e) => { e.preventDefault(); guard($('button', e.target), () => setRole($('#se').value, $('#sr').value)); });
  on(ctx.view, 'click', '[data-rm]', async (e, b) => { if (await confirmBox('Remove staff access for ' + b.dataset.rm + '? They keep their customer account.', 'Remove')) setRole(b.dataset.rm, 'customer'); });
  on(ctx.view, 'click', '[data-role]', (e, b) => { $('#se').value = b.dataset.role; $('#se').focus(); toast('Pick the new role and press Give access.'); });
}

// ---------- business settings ----------
const TOGGLES = [['collection_enabled', 'Let customers choose collection instead of delivery'], ['show_fee_estimate', 'Show an estimated service fee on the review screen']];
export async function settings(ctx) {
  const s = (k, d = '') => setting(k, d);
  const fares = Object.entries(state.fares);
  ctx.render(h`<h1>Business settings</h1><form id="f">
  <div class="card"><h3>Contact and WhatsApp (Help only)</h3><div class="field-row"><div><label for="cp">Business phone</label><input id="cp" value="${s('contact_phone')}"></div><div><label for="ce">Business email</label><input id="ce" type="email" value="${s('contact_email')}"></div><div><label for="wn">WhatsApp number (for Help &amp; questions)</label><input id="wn" value="${s('whatsapp_order_number')}"></div></div>
    ${TOGGLES.map(([k, l]) => h`<label class="check"><input type="checkbox" data-t="${k}" ${s(k) === 'on' ? 'checked' : ''}> ${l}</label>`)}
    <label for="su">Website address (used on flyers)</label><input id="su" value="${s('site_url')}" placeholder="https://yourname.netlify.app"></div>
  <div class="card" style="margin-top:12px"><h3>Messages shown to customers</h3><label for="bt">Banner at the top of the website (leave empty for none)</label><input id="bt" value="${s('banner_text')}">
    <label for="sn">Service notes</label><textarea id="sn">${s('service_notes')}</textarea><label for="pi">How customers pay (outside the app)</label><textarea id="pi">${s('payment_instructions')}</textarea>
    <label for="qr">Quick replies for chat (separate with ||)</label><textarea id="qr">${s('quick_replies')}</textarea></div>
  <div class="card" style="margin-top:12px"><h3>Transport fares and fee</h3><div class="field-row"><div><label for="fm">Which fares to use</label><select id="fm">${['average', 'cheap', 'normal'].map((m) => `<option value="${m}" ${s('fare_setting', 'average') === m ? 'selected' : ''}>${m}</option>`).joinRaw()}</select></div>
    <div><label for="fs">Customer share of round-trip transport (0.5 = half)</label><input id="fs" type="number" step="0.05" min="0" max="1" value="${s('customer_fee_share', '0.5')}"></div><div><label for="lw">Loyalty window (days)</label><input id="lw" type="number" min="1" value="${s('loyalty_window_days', '90')}"></div></div>
    <div class="tablewrap" style="margin-top:8px"><table><thead><tr><th>Trip (one way)</th><th class="num">Cheap fare</th><th class="num">Normal fare</th></tr></thead><tbody>${fares.map(([k, f]) => h`<tr><td>${f.label}</td><td class="num"><input class="fc" data-k="${k}" type="number" min="0" step="100" value="${f.cheap}" style="width:110px"></td><td class="num"><input class="fn" data-k="${k}" type="number" min="0" step="100" value="${f.normal}" style="width:110px"></td></tr>`)}</tbody></table></div>
    <div class="field-row"><div><label for="fb">Flyers budget for the project (MWK)</label><input id="fb" type="number" value="${s('flyers_total_budget', '5000')}"></div><div><label for="bb">Plastic bags budget (MWK)</label><input id="bb" type="number" value="${s('bags_total_budget', '5000')}"></div><div><label for="wd">Working days in the project</label><input id="wd" type="number" value="${s('working_days_total', '21')}"></div></div></div>
  <div class="card" style="margin-top:12px"><h3>Introduction video</h3><div class="field-row"><div><label for="vs">Source</label><select id="vs"><option value="none" ${s('intro_video_source') === 'none' ? 'selected' : ''}>No video</option><option value="link" ${s('intro_video_source') === 'link' ? 'selected' : ''}>YouTube or Vimeo link</option><option value="file" ${s('intro_video_source') === 'file' ? 'selected' : ''}>Uploaded video file</option></select></div>
    <div><label for="vu">Video link (recommended: YouTube, unlisted)</label><input id="vu" value="${s('intro_video_url')}" placeholder="https://youtu.be/..."></div></div>
    <label for="vf">Or upload a small video file (check your free storage limit first)</label><input id="vf" type="file" accept="video/*">${s('intro_video_file_url') ? h`<p class="small muted">A file is already uploaded.</p>` : ''}
    <div class="field-row"><div><label for="vt">Title</label><input id="vt" value="${s('intro_video_title')}"></div><div><label for="vp">Poster image</label><input id="vp" type="file" accept="image/*"></div></div>
    <label for="vd">Short description</label><input id="vd" value="${s('intro_video_description')}"><label for="vx">Transcript (the words of the video)</label><textarea id="vx">${s('intro_video_transcript')}</textarea></div>
  <p class="err" id="msg"></p><button class="btn" type="submit" style="margin-top:12px">Save settings</button> <button class="btn ghost" type="button" id="ex">Export all data (CSV)</button></form>`);
  $('#f').addEventListener('submit', async (e) => {
    e.preventDefault();
    await guard($('button[type=submit]', e.target), async () => {
      const rows = { contact_phone: $('#cp').value.trim(), contact_email: $('#ce').value.trim(), whatsapp_order_number: $('#wn').value.trim(), site_url: $('#su').value.trim(), banner_text: $('#bt').value.trim(), service_notes: $('#sn').value.trim(), payment_instructions: $('#pi').value.trim(), quick_replies: $('#qr').value.trim(),
        fare_setting: $('#fm').value, customer_fee_share: $('#fs').value, loyalty_window_days: $('#lw').value, flyers_total_budget: $('#fb').value, bags_total_budget: $('#bb').value, working_days_total: $('#wd').value,
        intro_video_source: $('#vs').value, intro_video_url: $('#vu').value.trim(), intro_video_title: $('#vt').value.trim(), intro_video_description: $('#vd').value.trim(), intro_video_transcript: $('#vx').value.trim() };
      $$('[data-t]').forEach((c) => { rows[c.dataset.t] = c.checked ? 'on' : 'off'; });
      if ($('#vf').files[0]) rows.intro_video_file_url = await uploadPublic('video', $('#vf').files[0], { compress: false });
      if ($('#vp').files[0]) rows.intro_video_poster_url = await uploadPublic('video', $('#vp').files[0]);
      const { error } = await sb.from('settings').upsert(Object.entries(rows).map(([key, value]) => ({ key, value: String(value ?? '') })), { onConflict: 'key' });
      if (error) throw error;
      for (const inp of $$('.fc')) { const k = inp.dataset.k; const n = $(`.fn[data-k="${k}"]`).value; const r = await sb.from('fares').update({ cheap: Number(inp.value), normal: Number(n) }).eq('leg', k); if (r.error) throw r.error; }
      Object.assign(state.settings, rows); toast('Settings saved. Reload the page to see every change.', 'success');
    });
  });
  $('#ex').addEventListener('click', async (e) => guard(e.target, async () => {
    for (const t of ['customers', 'orders', 'order_items', 'products', 'categories', 'payments', 'feedback', 'trips']) downloadCSV(t + '.csv', await fetchAll(t));
  }));
}

// ---------- privacy requests and audit log ----------
export async function privacyAudit(ctx) {
  const reqs = await fetchAll('privacy_requests', '*', (b) => b.order('created_at', { ascending: false }));
  const cm = await customerMap(reqs.map((r) => r.customer_id));
  const logs = can('audit') ? (await sb.from('audit_log').select('*').order('created_at', { ascending: false }).limit(200)).data || [] : null;
  ctx.render(h`<h1>Privacy requests and audit log</h1><h2>Privacy requests</h2>
  <div class="tablewrap"><table><thead><tr><th>Date</th><th>Customer</th><th>Request</th><th>Status</th><th></th></tr></thead><tbody>
    ${reqs.map((r) => h`<tr><td>${fmtDate(r.created_at)}</td><td>${cName(cm, r.customer_id)}</td><td><b>${r.type}</b><br><span class="small">${r.details || ''}</span></td><td>${r.status.replace('_', ' ')}${r.response_note ? h`<br><span class="small muted">${r.response_note}</span>` : ''}</td><td><button class="btn sm ghost" data-r="${r.id}">Respond</button></td></tr>`)}
    ${reqs.length ? '' : h`<tr><td colspan="5" class="center muted">No privacy requests.</td></tr>`}</tbody></table></div>
  ${logs ? h`<h2 style="margin-top:20px">Audit log (latest 200)</h2><div class="tablewrap"><table><thead><tr><th>When</th><th>Action</th><th>Record</th><th>Details</th></tr></thead><tbody>${logs.map((l) => h`<tr><td class="small">${fmtDateTime(l.created_at)}</td><td>${l.action}</td><td class="small">${l.table_name || ''} ${l.record_id || ''}</td><td class="small">${l.details || ''}</td></tr>`)}</tbody></table></div><button class="btn ghost sm" id="ea" style="margin-top:8px">Export audit log CSV</button>` : note('The audit log is for the owner only.')}`);
  on(ctx.view, 'click', '[data-r]', (e, b) => {
    const r = reqs.find((x) => x.id === b.dataset.r);
    const m = modal('Respond to request', h`<form id="rf"><p><b>${r.type}</b>: ${r.details || ''}</p><label for="rs">Status</label><select id="rs">${['open', 'in_progress', 'done', 'declined'].map((s) => `<option ${s === r.status ? 'selected' : ''}>${s}</option>`).joinRaw()}</select><label for="rn">Reply to the customer</label><textarea id="rn">${r.response_note || ''}</textarea><button class="btn" type="submit">Save</button></form>`);
    $('#rf', m.el).addEventListener('submit', async (ev) => { ev.preventDefault(); const { error } = await sb.from('privacy_requests').update({ status: $('#rs').value, response_note: $('#rn').value.trim() || null, responded_at: new Date().toISOString() }).eq('id', r.id); if (error) return toast(error.message, 'error'); m.close(); privacyAudit(ctx); });
  });
  $('#ea')?.addEventListener('click', () => downloadCSV('audit-log.csv', logs));
}

// ---------- staff profile and security ----------
export async function adminProfile(ctx) {
  const c = state.customer;
  ctx.render(h`<h1>My staff profile</h1><div class="grid g2"><div class="card"><h3>${c.name}</h3><p>Email: ${c.email}<br>Role: <b>${ROLE_LABEL[state.role]}</b><br>Customer ID: ${c.customer_code}</p><p class="small muted">Use a strong password. Never share your staff sign-in with anyone.</p></div>
  <form class="card" id="pw"><h3>Change password</h3><label for="p1">New password (at least 8 characters)</label><input id="p1" type="password" minlength="8" required autocomplete="new-password"><button class="btn navy" type="submit" style="margin-top:10px">Change password</button></form></div>
  <p style="margin-top:12px"><button class="btn danger" id="out">Sign out</button></p>`);
  $('#pw').addEventListener('submit', async (e) => { e.preventDefault(); await guard($('button', e.target), async () => { const { error } = await sb.auth.updateUser({ password: $('#p1').value }); if (error) throw error; $('#p1').value = ''; toast('Password changed.', 'success'); }); });
  $('#out').addEventListener('click', async () => { if (await confirmBox('Sign out of the staff area?', 'Sign out')) { await sb.auth.signOut(); go('/admin/login'); } });
}
