// Staff area, part 2: trip planner, messages inbox, reviews and uploads, partners, discounts.
import { sb, state, h, raw, esc, $, $$, on, go, mwk, num, fmtDate, fmtDateTime, isoDate, nextSaturday, toast, guard, confirmBox, modal, can, isAdminRole, uploadPublic, removePublicFile, statusBadge, STATUS_LABEL } from '../lib.js?v=34';
import { setting, marketName, fareMode, feeShare } from '../data.js?v=34';
import { routeCosts, routeTypeFor, breakEven, shoppingList, ROUTE_NAMES } from '../pricing.js?v=34';
import { stars } from './shared.js?v=34';
import { mountChat } from '../chat.js?v=34';

// ---------- trip planner ----------
export async function trip(ctx) {
  const date = ctx.query.d || nextSaturday();
  const { data: ords } = await sb.from('orders').select('*').eq('delivery_date', date).neq('status', 'cancelled').order('created_at');
  const orders = ords || [];
  const ids = orders.map((o) => o.id);
  const [it, cs, tr] = await Promise.all([
    ids.length ? sb.from('order_items').select('*').in('order_id', ids) : { data: [] },
    orders.length ? sb.from('customers').select('id,name,phone').in('id', [...new Set(orders.map((o) => o.customer_id))]) : { data: [] },
    sb.from('trips').select('*').eq('trip_date', date).maybeSingle(),
  ]);
  const cm = Object.fromEntries((cs.data || []).map((c) => [c.id, c]));
  orders.forEach((o) => { o.items = (it.data || []).filter((i) => i.order_id === o.id).map((i) => ({ ...i, market: i.market || (o.markets || [])[0] || 'other' })); });
  const markets = [...new Set(orders.flatMap((o) => o.markets || []))];
  const auto = routeTypeFor(markets);
  const route = ctx.query.r || (tr.data && tr.data.route_type) || auto || 'route1';
  const costs = routeCosts(state.fares, fareMode());
  const planned = costs[route];
  const fees = orders.reduce((s, o) => s + Number(o.total_service_fee), 0);
  const days = Number(setting('working_days_total', '21')) || 21;
  const other = (Number(setting('flyers_total_budget', '5000')) + Number(setting('bags_total_budget', '5000'))) / days;
  const actual = tr.data && tr.data.actual_transport_cost != null ? tr.data.actual_transport_cost : planned;
  const profit = fees - Number(actual) - other;
  const be = breakEven(state.fares, fareMode(), feeShare());
  const custM = new Set(orders.filter((o) => (o.markets || []).includes('mitundu')).map((o) => o.customer_id)).size;
  const custT = new Set(orders.filter((o) => (o.markets || []).includes('town')).map((o) => o.customer_id)).size;
  const needT = route === 'route3' ? be.route3.town : route === 'route2' ? be.route2 : 0, needM = route === 'route3' ? be.route3.mitundu : route === 'route1' ? be.route1 : 0;
  const covered = custT >= needT && custM >= needM;
  const lists = shoppingList(orders);
  ctx.render(h`<h1>Trip planner</h1>
  <form id="df" class="field-row card" style="margin-bottom:12px"><div><label for="d">Date</label><input id="d" type="date" value="${date}"></div>
    <div><label for="r">Route</label><select id="r">${Object.entries(ROUTE_NAMES).map(([k, v]) => `<option value="${k}" ${k === route ? 'selected' : ''}>${v}${k === auto ? ' (suggested)' : ''}</option>`).joinRaw()}</select></div><div style="align-self:end"><button class="btn navy" type="submit">Show</button></div></form>
  <div class="grid g4"><div class="kpi"><b>${orders.length}</b><span>Orders for ${fmtDate(date)}</span></div><div class="kpi"><b>${mwk(fees)}</b><span>Service fees</span></div><div class="kpi"><b>${mwk(planned)}</b><span>Planned transport</span></div><div class="kpi"><b>${mwk(profit)}</b><span>Expected profit</span></div></div>
  <div class="card" style="margin:12px 0"><p><b>Break-even:</b> this route needs ${needT ? needT + ' Town customer(s)' : ''}${needT && needM ? ' and ' : ''}${needM ? needM + ' Mitundu customer(s)' : ''} to cover the transport. You have ${custT} Town and ${custM} Mitundu customer(s). ${covered ? h`<span class="ok">Transport is covered.</span>` : h`<span class="err">Not covered yet.</span>`}</p>
    <form id="tf" class="field-row"><div><label for="ac">Actual transport paid (MWK)</label><input id="ac" type="number" min="0" value="${actual}"></div><div><label for="tn">Notes</label><input id="tn" value="${tr.data?.notes || ''}"></div><div style="align-self:end"><button class="btn sm" type="submit">Save this trip</button></div></form></div>
  <div class="grid g2"><div><h2>Shopping list</h2>${Object.keys(lists).length ? Object.entries(lists).map(([mk, l]) => h`<h3>${marketName(mk) || 'Other'}</h3><div class="tablewrap"><table><thead><tr><th>Item</th><th class="num">Total</th><th>Notes</th></tr></thead><tbody>${l.map((x) => h`<tr><td>${x.name}</td><td class="num"><b>${num(x.qty)} ${x.unit}</b></td><td class="small">${x.notes.join('; ')}</td></tr>`)}</tbody></table></div>`) : h`<div class="card"><p class="muted">No items for this date.</p></div>`}</div>
  <div><h2>Delivery list</h2><div class="tablewrap"><table><thead><tr><th>Customer</th><th>Place</th><th>Items</th></tr></thead><tbody>${orders.map((o) => h`<tr><td><a href="#/admin/orders/${o.id}">${(cm[o.customer_id] || {}).name || ''}</a><br><span class="small muted">${(cm[o.customer_id] || {}).phone || ''}</span><br>${statusBadge(o.status)}</td><td>${o.delivery_place}</td><td class="small">${o.items.map((i) => `${i.item_name} ${num(i.quantity)} ${i.unit}`).join(', ')}</td></tr>`)}${orders.length ? '' : h`<tr><td colspan="3" class="muted center">No deliveries.</td></tr>`}</tbody></table></div></div></div>
  <div class="row no-print" style="margin-top:12px"><button class="btn ghost" onclick="window.print()">Print</button>${can('orders') ? h`<button class="btn ghost" id="gen">Create this day's standing orders</button>` : ''}</div>`);
  $('#df').addEventListener('submit', (e) => { e.preventDefault(); go(`/admin/trip?d=${$('#d').value}&r=${$('#r').value}`); });
  $('#tf').addEventListener('submit', async (e) => {
    e.preventDefault();
    await guard($('button', e.target), async () => {
      const { error } = await sb.from('trips').upsert({ trip_date: date, route_type: route, planned_transport_cost: planned, actual_transport_cost: Number($('#ac').value), fees_collected: fees, notes: $('#tn').value.trim() || null }, { onConflict: 'trip_date' });
      if (error) throw error; toast('Trip saved.', 'success'); trip(ctx);
    });
  });
  $('#gen')?.addEventListener('click', (e) => guard(e.target, async () => { const { data, error } = await sb.rpc('generate_standing_orders', { p_date: date }); if (error) throw error; toast(`${data} standing order(s) created.`, 'success'); trip(ctx); }));
}

// ---------- messages inbox ----------
export async function messages(ctx) {
  const { data } = await sb.from('conversations').select('*').order('last_message_at', { ascending: false }).limit(150);
  const convs = (data || []).sort((a, b) => (b.unread_for_owner > 0) - (a.unread_for_owner > 0));
  const cids = [...new Set(convs.map((c) => c.customer_id))], oids = convs.filter((c) => c.order_id).map((c) => c.order_id);
  const [cs, os] = await Promise.all([cids.length ? sb.from('customers').select('id,name,customer_code').in('id', cids) : { data: [] }, oids.length ? sb.from('orders').select('id,order_code').in('id', oids) : { data: [] }]);
  const cm = Object.fromEntries((cs.data || []).map((c) => [c.id, c])), om = Object.fromEntries((os.data || []).map((o) => [o.id, o]));
  const sel = ctx.query.c || (convs[0] || {}).id;
  ctx.render(h`<h1>Messages</h1><div class="grid" style="grid-template-columns:minmax(0,300px) minmax(0,1fr)">
    <div class="card convs" style="padding:0;max-height:70vh;overflow:auto">${convs.map((c) => h`<a class="c ${c.id === sel ? 'active' : ''}" href="#/admin/messages?c=${c.id}"><b class="${c.unread_for_owner ? 'unread' : ''}">${(cm[c.customer_id] || {}).name || 'Customer'}</b>${c.unread_for_owner ? h` <span class="pill">${c.unread_for_owner}</span>` : ''}<br><span class="small muted">${c.order_id ? 'Order ' + ((om[c.order_id] || {}).order_code || '') : 'General'} &middot; ${fmtDateTime(c.last_message_at)}</span></a>`)}${convs.length ? '' : h`<p class="muted center" style="padding:16px">No conversations yet.</p>`}</div>
    <div id="chat">${sel ? '' : h`<div class="card"><p>Pick a conversation.</p></div>`}</div></div>`);
  if (sel) { const stop = await mountChat($('#chat', ctx.view), sel, { admin: true }); ctx.onLeave(stop); }
}

// ---------- reviews, testimonials and gallery ----------
export async function reviews(ctx) {
  const [fb, te, ga] = await Promise.all([sb.from('feedback').select('*').order('created_at', { ascending: false }), sb.from('testimonials').select('*').order('created_at', { ascending: false }), sb.from('gallery').select('*').order('created_at', { ascending: false })]);
  const feedback = fb.data || [], tests = te.data || [], gal = ga.data || [];
  const ids = [...new Set(feedback.map((f) => f.customer_id))];
  const { data: cs } = ids.length ? await sb.from('customers').select('id,name').in('id', ids) : { data: [] };
  const cm = Object.fromEntries((cs || []).map((c) => [c.id, c.name]));
  ctx.render(h`<h1>Reviews and photos</h1>
  <h2>Customer ratings</h2><div class="tablewrap"><table><thead><tr><th>Customer</th><th>Rating</th><th>Comment</th><th>Public?</th><th>Status</th><th></th></tr></thead><tbody>
    ${feedback.map((f) => h`<tr><td>${cm[f.customer_id] || ''}</td><td>${stars(f.rating)}</td><td>${f.comment || ''}</td><td>${f.show_publicly ? 'Agreed' : 'No'}</td><td>${f.approved ? 'Shown' : 'Hidden'}</td><td class="row"><button class="btn sm ${f.approved ? 'ghost' : ''}" data-ap="${f.id}" data-on="${f.approved}">${f.approved ? 'Hide' : 'Approve'}</button></td></tr>`)}${feedback.length ? '' : h`<tr><td colspan="6" class="muted center">No ratings yet.</td></tr>`}</tbody></table></div>
  <div class="row between" style="margin-top:20px"><h2>Testimonials (with photos)</h2><button class="btn" id="at">Add testimonial</button></div>
  <div class="grid g3">${tests.map((t) => h`<div class="card">${t.image_url ? h`<img class="thumb" src="${t.image_url}" alt="">` : ''}<p><b>${t.display_name}</b> ${t.rating ? stars(t.rating) : ''}</p><p>${t.quote || ''}</p><p class="small muted">Consent: ${t.consent_method}, ${fmtDate(t.consent_date)}<br>${t.visible ? 'Visible' : 'Hidden'}</p><div class="row"><button class="btn sm ghost" data-tv="${t.id}" data-on="${t.visible}">${t.visible ? 'Hide' : 'Show'}</button><button class="btn sm danger" data-td="${t.id}">Delete</button></div></div>`)}</div>
  <div class="row between" style="margin-top:20px"><h2>Gallery</h2><button class="btn" id="ag">Add photo</button></div>
  <div class="grid g3">${gal.map((g) => h`<div class="card"><img class="thumb" src="${g.image_url}" alt=""><p>${g.title || ''}<br><span class="small muted">${g.caption || ''}</span></p><div class="row"><button class="btn sm ghost" data-gv="${g.id}" data-on="${g.visible}">${g.visible ? 'Hide' : 'Show'}</button><button class="btn sm danger" data-gd="${g.id}">Delete</button></div></div>`)}</div>`);
  const again = () => reviews(ctx);
  on(ctx.view, 'click', '[data-ap]', async (e, b) => { const { error } = await sb.from('feedback').update({ approved: b.dataset.on !== 'true' }).eq('id', b.dataset.ap); if (error) return toast(error.message, 'error'); again(); });
  on(ctx.view, 'click', '[data-tv]', async (e, b) => { await sb.from('testimonials').update({ visible: b.dataset.on !== 'true' }).eq('id', b.dataset.tv); again(); });
  on(ctx.view, 'click', '[data-gv]', async (e, b) => { await sb.from('gallery').update({ visible: b.dataset.on !== 'true' }).eq('id', b.dataset.gv); again(); });
  on(ctx.view, 'click', '[data-td]', async (e, b) => { if (!(await confirmBox('Delete this testimonial and its photo?', 'Delete'))) return; const t = tests.find((x) => x.id === b.dataset.td); await removePublicFile(t.image_url); await sb.from('testimonials').delete().eq('id', t.id); again(); });
  on(ctx.view, 'click', '[data-gd]', async (e, b) => { if (!(await confirmBox('Delete this photo?', 'Delete'))) return; const g = gal.find((x) => x.id === b.dataset.gd); await removePublicFile(g.image_url); await sb.from('gallery').delete().eq('id', g.id); again(); });
  $('#at').addEventListener('click', () => {
    const m = modal('Add testimonial', h`<form id="tf"><label for="tn">Customer name (first name is enough)</label><input id="tn" required><label for="tq">What they said</label><textarea id="tq"></textarea><label for="tr">Rating</label><select id="tr"><option value="">No rating</option>${[5, 4, 3, 2, 1].map((n) => `<option>${n}</option>`).joinRaw()}</select>
      <label for="ti">Photo (optional)</label><input id="ti" type="file" accept="image/*"><label for="tm">How did they give consent?</label><input id="tm" required placeholder="e.g. in person, on WhatsApp, in the app chat">
      <label class="check"><input type="checkbox" id="tc" required> The customer agreed that their name, words and photo may be shown on the website.</label><p class="err" id="tmsg"></p><button class="btn" type="submit">Save</button></form>`);
    $('#tf', m.el).addEventListener('submit', async (e) => {
      e.preventDefault();
      await guard($('button', e.target), async () => {
        const f = $('#ti').files[0]; const image_url = f ? await uploadPublic('testimonials', f) : null;
        const { error } = await sb.from('testimonials').insert({ display_name: $('#tn').value.trim(), quote: $('#tq').value.trim() || null, rating: $('#tr').value ? Number($('#tr').value) : null, image_url, consent_given: $('#tc').checked, consent_method: $('#tm').value.trim() });
        if (error) throw error; m.close(); toast('Testimonial added.', 'success'); again();
      });
    });
  });
  $('#ag').addEventListener('click', () => {
    const m = modal('Add gallery photo', h`<form id="gf"><label for="gi">Photo</label><input id="gi" type="file" accept="image/*" required><label for="gt">Title</label><input id="gt"><label for="gc">Caption</label><input id="gc"><label class="check"><input type="checkbox" required> Anyone shown in the photo agreed to it being published.</label><button class="btn" type="submit">Upload</button></form>`);
    $('#gf', m.el).addEventListener('submit', async (e) => {
      e.preventDefault();
      await guard($('button', e.target), async () => {
        const image_url = await uploadPublic('gallery', $('#gi').files[0]);
        const { error } = await sb.from('gallery').insert({ image_url, title: $('#gt').value.trim() || null, caption: $('#gc').value.trim() || null });
        if (error) throw error; m.close(); toast('Photo added.', 'success'); again();
      });
    });
  });
}

// ---------- partners and standing orders ----------
export async function partners(ctx) {
  const [p, so, cs] = await Promise.all([sb.from('partners').select('*').order('business_name'), sb.from('standing_orders').select('*').order('created_at'), sb.from('customers').select('id,name,customer_code').order('name')]);
  const list = p.data || [], standing = so.data || [], custs = cs.data || [];
  const cm = Object.fromEntries(custs.map((c) => [c.id, c]));
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  ctx.render(h`<div class="row between"><h1>Partners</h1><button class="btn" id="ap">Add partner</button></div>
  <div class="grid g2">${list.map((x) => h`<div class="card row">${x.logo_url ? h`<img src="${x.logo_url}" alt="" width="56" height="56" style="object-fit:cover;border-radius:10px">` : ''}<div style="flex:1;min-width:180px"><b>${x.business_name}</b><br><span class="small">${x.description || ''}</span><br><span class="small muted">${x.show_publicly ? 'Shown on the website' : 'Not shown publicly'}${x.customer_id ? ' · account: ' + ((cm[x.customer_id] || {}).name || '') : ''}</span><div class="row" style="margin-top:6px"><button class="btn sm ghost" data-pe="${x.id}">Edit</button><button class="btn sm danger" data-pd="${x.id}">Delete</button></div></div></div>`)}</div>
  <div class="row between" style="margin-top:24px"><h2>Standing (repeat) orders</h2><button class="btn" id="as">Add standing order</button></div>
  <div class="tablewrap"><table><thead><tr><th>Customer</th><th>Day</th><th>Buy at</th><th>Items</th><th>Status</th><th></th></tr></thead><tbody>${standing.map((s) => h`<tr><td>${(cm[s.customer_id] || {}).name || ''}</td><td>${DAYS[s.weekday]}</td><td>${(s.markets || []).map(marketName).join(', ')}</td><td class="small">${(s.items || []).map((i) => `${i.item_name} ${i.quantity} ${i.unit}`).join(', ')}</td><td>${s.active ? 'Active' : 'Paused'}</td><td class="row"><button class="btn sm ghost" data-st="${s.id}" data-on="${s.active}">${s.active ? 'Pause' : 'Resume'}</button><button class="btn sm danger" data-sd="${s.id}">Delete</button></td></tr>`)}${standing.length ? '' : h`<tr><td colspan="6" class="muted center">No standing orders.</td></tr>`}</tbody></table></div>
  <p class="small muted">Standing orders become real orders when you press "Create this day's standing orders" in the Trip planner.</p>`);
  const again = () => partners(ctx);
  const editPartner = (x) => {
    const m = modal(x ? 'Edit partner' : 'Add partner', h`<form id="pf"><label for="pn">Business name</label><input id="pn" required value="${x?.business_name || ''}"><label for="pd">Description</label><textarea id="pd">${x?.description || ''}</textarea>
      <label for="pl">Logo (optional)</label><input id="pl" type="file" accept="image/*"><label for="pc">Linked customer account</label><select id="pc"><option value="">None</option>${custs.map((c) => `<option value="${c.id}" ${c.id === x?.customer_id ? 'selected' : ''}>${esc(c.name)} (${esc(c.customer_code)})</option>`).joinRaw()}</select>
      <label class="check"><input type="checkbox" id="ps" ${x?.show_publicly ? 'checked' : ''}> Show on the website (only after the partner agreed)</label><button class="btn" type="submit">Save</button></form>`);
    $('#pf', m.el).addEventListener('submit', async (e) => {
      e.preventDefault();
      await guard($('button', e.target), async () => {
        let logo_url = x?.logo_url || null; const f = $('#pl').files[0]; if (f) { logo_url = await uploadPublic('partners', f); if (x?.logo_url) await removePublicFile(x.logo_url); }
        const row = { business_name: $('#pn').value.trim(), description: $('#pd').value.trim() || null, logo_url, customer_id: $('#pc').value || null, show_publicly: $('#ps').checked };
        const r = x ? await sb.from('partners').update(row).eq('id', x.id) : await sb.from('partners').insert(row);
        if (r.error) throw r.error; m.close(); toast('Partner saved.', 'success'); again();
      });
    });
  };
  $('#ap').addEventListener('click', () => editPartner(null));
  on(ctx.view, 'click', '[data-pe]', (e, b) => editPartner(list.find((x) => x.id === b.dataset.pe)));
  on(ctx.view, 'click', '[data-pd]', async (e, b) => { if (!(await confirmBox('Delete this partner?', 'Delete'))) return; const x = list.find((y) => y.id === b.dataset.pd); await removePublicFile(x.logo_url); await sb.from('partners').delete().eq('id', x.id); again(); });
  on(ctx.view, 'click', '[data-st]', async (e, b) => { await sb.from('standing_orders').update({ active: b.dataset.on !== 'true' }).eq('id', b.dataset.st); again(); });
  on(ctx.view, 'click', '[data-sd]', async (e, b) => { if (await confirmBox('Delete this standing order?', 'Delete')) { await sb.from('standing_orders').delete().eq('id', b.dataset.sd); again(); } });
  $('#as').addEventListener('click', () => {
    const m = modal('Add standing order', h`<form id="sf"><label for="sc">Customer</label><select id="sc" required>${custs.map((c) => `<option value="${c.id}">${esc(c.name)} (${esc(c.customer_code)})</option>`).joinRaw()}</select>
      <label for="sw">Repeats every</label><select id="sw">${DAYS.map((d, i) => `<option value="${i}" ${i === 6 ? 'selected' : ''}>${d}</option>`).joinRaw()}</select>
      <label>Buy at</label>${state.markets.map((mk) => `<label class="check"><input type="checkbox" name="mk" value="${esc(mk.key)}"> ${esc(mk.name)}</label>`).joinRaw()}
      <label for="si">Items (one per line: name, quantity, unit)</label><textarea id="si" required placeholder="Irish potatoes, 10, kg"></textarea><label for="sp">Delivery place</label><input id="sp" required><label for="sx">Discount % (optional, blank = automatic)</label><input id="sx" type="number" min="0" max="100">
      <button class="btn" type="submit" style="margin-top:10px">Save</button></form>`);
    $('#sf', m.el).addEventListener('submit', async (e) => {
      e.preventDefault();
      await guard($('button', e.target), async () => {
        const markets = $$('input[name=mk]:checked', m.el).map((i) => i.value);
        const items = $('#si').value.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const [n, q, u] = l.split(',').map((s) => s.trim()); return { item_name: n, quantity: Number(q) || 1, unit: u || 'piece', market: markets[0] || null }; });
        const { error } = await sb.from('standing_orders').insert({ customer_id: $('#sc').value, weekday: Number($('#sw').value), markets, delivery_place: $('#sp').value.trim(), items, discount_percent: $('#sx').value === '' ? null : Number($('#sx').value) });
        if (error) throw error; m.close(); toast('Standing order saved.', 'success'); again();
      });
    });
  });
}

// ---------- loyalty discounts ----------
export async function discounts(ctx) {
  const { data } = await sb.from('loyalty_levels').select('*').order('min_orders');
  const list = data || [];
  ctx.render(h`<h1>Loyalty discounts</h1><p class="muted">Discounts apply to the service fee only, never to the goods. Customers move up by completed orders in the last ${setting('loyalty_window_days', '90')} days.</p>
  <div class="tablewrap"><table><thead><tr><th>Level name</th><th>Completed orders needed</th><th>Discount %</th><th></th></tr></thead><tbody>${list.map((l) => h`<tr data-l="${l.id}"><td><input class="ln" value="${l.name}"></td><td><input class="lm" type="number" min="0" value="${l.min_orders}" style="width:100px"></td><td><input class="ld" type="number" min="0" max="100" value="${l.discount_percent}" style="width:100px"></td><td class="row"><button class="btn sm navy" data-s>Save</button><button class="btn sm danger" data-d>Delete</button></td></tr>`)}</tbody></table></div>
  <form id="nf" class="card field-row" style="margin-top:12px"><div><label for="nn">New level name</label><input id="nn" required></div><div><label for="nm">Orders needed</label><input id="nm" type="number" min="0" required></div><div><label for="nd">Discount %</label><input id="nd" type="number" min="0" max="100" required></div><div style="align-self:end"><button class="btn" type="submit">Add level</button></div></form>
  <p class="small muted">To give one customer a special discount, open the customer and set a loyalty discount override. For a single order, change the discount on that order.</p>`);
  on(ctx.view, 'click', '[data-s]', async (e, b) => { const tr = b.closest('tr'); const { error } = await sb.from('loyalty_levels').update({ name: $('.ln', tr).value.trim(), min_orders: Number($('.lm', tr).value), discount_percent: Number($('.ld', tr).value) }).eq('id', tr.dataset.l); if (error) return toast(error.message, 'error'); toast('Saved.', 'success'); });
  on(ctx.view, 'click', '[data-d]', async (e, b) => { if (!(await confirmBox('Delete this level?', 'Delete'))) return; await sb.from('loyalty_levels').delete().eq('id', b.closest('tr').dataset.l); discounts(ctx); });
  $('#nf').addEventListener('submit', async (e) => { e.preventDefault(); const { error } = await sb.from('loyalty_levels').insert({ name: $('#nn').value.trim(), min_orders: Number($('#nm').value), discount_percent: Number($('#nd').value) }); if (error) return toast(error.message, 'error'); discounts(ctx); });
}
