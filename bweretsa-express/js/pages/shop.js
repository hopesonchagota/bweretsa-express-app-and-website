// Shopping: catalogue, search, product, cart, review order, WhatsApp hand-off.
import { sb, state, h, raw, esc, $, $$, on, go, mwk, num, fmtDate, toast, guard, cart, queue, nextSaturday, isoDate, waLink, UNITS, PAY_LABEL, AVAIL_LABEL, debounce } from '../lib.js';
import { setting, flag, marketName, feeFor } from '../data.js';
import { productCard, bindProductActions, itemsTable, statusText } from './shared.js';

async function loadCatalogue() {
  const [c, p] = await Promise.all([
    sb.from('categories').select('*').eq('active', true).order('sort'),
    sb.from('products').select('*').eq('active', true).order('sort').order('name'),
  ]);
  if (c.error) throw c.error; if (p.error) throw p.error;
  return { categories: c.data || [], products: p.data || [] };
}

async function renderCatalogue(ctx, catId) {
  const { categories, products } = await loadCatalogue();
  const list = catId ? products.filter((p) => p.category_id === catId) : products;
  const cat = categories.find((c) => c.id === catId);
  ctx.render(h`<h1>${cat ? cat.name : 'Shop'}</h1>
  <div class="chips"><a class="chip ${catId ? '' : 'active'}" href="#/shop">All products</a>${categories.map((c) => h`<a class="chip ${c.id === catId ? 'active' : ''}" href="#/shop/c/${c.id}">${c.name}</a>`)}</div>
  <form id="sf" class="row" style="margin:8px 0 14px"><input id="q" type="search" placeholder="Search for a product" aria-label="Search products" style="flex:1;min-width:200px"><button class="btn navy" type="submit">Search</button></form>
  ${!catId && categories.length ? h`<div class="grid g4" style="margin-bottom:16px">${categories.map((c) => h`<a class="card catcard" href="#/shop/c/${c.id}">${c.image_url ? h`<img src="${c.image_url}" alt="" loading="lazy">` : h`<span style="font-size:1.8rem">&#128717;</span>`}<span>${c.name}</span></a>`)}</div>` : ''}
  ${list.length ? h`<div class="grid g3">${list.map(productCard)}</div>` : h`<div class="card center"><p>No products in this category yet. You can still <a href="#/cart">request an item</a> by name.</p></div>`}
  <p class="center" style="margin-top:20px"><a class="btn" href="#/cart">View my order (${cart.count()})</a></p>`);
  $('#sf', ctx.view).addEventListener('submit', (e) => { e.preventDefault(); go('/search?q=' + encodeURIComponent($('#q').value.trim())); });
  bindProductActions(ctx.view, products);
}
export const shop = (ctx) => renderCatalogue(ctx, null);
export const category = (ctx) => renderCatalogue(ctx, ctx.params.id);

export async function product(ctx) {
  const { data: p, error } = await sb.from('products').select('*').eq('id', ctx.params.id).maybeSingle();
  if (error) throw error;
  if (!p || !p.active) { ctx.render(h`<div class="card center"><h2>Product not found</h2><a class="btn" href="#/shop">Back to the catalogue</a></div>`); return; }
  const [cat, rel] = await Promise.all([
    p.category_id ? sb.from('categories').select('name').eq('id', p.category_id).maybeSingle() : { data: null },
    p.category_id ? sb.from('products').select('*').eq('active', true).eq('category_id', p.category_id).neq('id', p.id).limit(3) : { data: [] },
  ]);
  const out = p.availability === 'out';
  ctx.render(h`<p><a href="#/shop">&larr; Back to the catalogue</a></p>
  <div class="grid g2"><div>${p.image_url ? h`<img class="thumb" src="${p.image_url}" alt="${p.name}" style="aspect-ratio:1/1">` : h`<div class="noimg" style="height:260px;border-radius:12px" aria-hidden="true">&#128722;</div>`}</div>
  <div class="card"><h1>${p.name}</h1>
    <p><span class="badge av-${p.availability}">${AVAIL_LABEL[p.availability]}</span> ${cat.data ? h`<span class="pill">${cat.data.name}</span>` : ''}</p>
    <p>${p.description || ''}</p>
    <p class="small muted">${p.unit ? 'Sold by: ' + p.unit : ''}${p.market ? ' &middot; Bought at: ' + marketName(p.market) : ''}</p>
    ${p.guide_price ? h`<p>Guide price: about <b>${mwk(p.guide_price)}</b>${p.unit ? ' per ' + p.unit : ''}</p>` : ''}
    <p class="small muted">The business confirms the final price before buying.</p>
    <label for="qty">Quantity${p.unit ? ' (' + p.unit + ')' : ''}</label>
    <div class="qty"><button type="button" data-d="-1" aria-label="Less">&minus;</button><input id="qty" type="number" min="0.5" step="0.5" value="1"><button type="button" data-d="1" aria-label="More">+</button></div>
    <p style="margin-top:14px"><button class="btn block" id="add" ${out ? 'disabled' : ''}>${out ? 'Out of stock' : 'Add to order'}</button></p></div></div>
  ${(rel.data || []).length ? h`<h2 style="margin-top:24px">More like this</h2><div class="grid g3">${rel.data.map(productCard)}</div>` : ''}`);
  on(ctx.view, 'click', '.qty [data-d]', (e, b) => { const i = $('#qty'); i.value = Math.max(0.5, (Number(i.value) || 1) + Number(b.dataset.d)); });
  $('#add')?.addEventListener('click', () => {
    cart.add({ product_id: p.id, name: p.name, unit: p.unit || 'piece', qty: Number($('#qty').value) || 1, market: p.market || '', image: p.image_url || '' });
    toast(`${p.name} added to your order.`, 'success');
  });
  bindProductActions(ctx.view, rel.data || []);
}

export async function search(ctx) {
  const q = (ctx.query.q || '').trim();
  const recent = JSON.parse(localStorage.getItem('bx_recent') || '[]');
  const { products } = await loadCatalogue();
  const ql = q.toLowerCase();
  const found = q ? products.filter((p) => (p.name + ' ' + (p.description || '')).toLowerCase().includes(ql)) : [];
  if (q) localStorage.setItem('bx_recent', JSON.stringify([q, ...recent.filter((r) => r !== q)].slice(0, 6)));
  ctx.render(h`<h1>Search</h1>
  <form id="sf" class="row"><input id="q" type="search" value="${q}" placeholder="Search for a product" aria-label="Search products" style="flex:1;min-width:200px"><button class="btn" type="submit">Search</button></form>
  ${!q ? h`${recent.length ? h`<h3 style="margin-top:16px">Recent searches</h3><div class="chips">${recent.map((r) => h`<a class="chip" href="#/search?q=${encodeURIComponent(r)}">${r}</a>`)}</div>` : h`<p class="muted" style="margin-top:14px">Type a product name to search.</p>`}`
    : found.length ? h`<p class="muted" style="margin-top:12px">${found.length} result${found.length === 1 ? '' : 's'} for "${q}"</p><div class="grid g3">${found.map(productCard)}</div>`
    : h`<div class="card" style="margin-top:14px"><h3>No results for "${q}"</h3><p>We can still try to find it for you. Add it as a request and the business will confirm.</p><button class="btn" id="req">Request "${q}"</button> <a class="btn ghost" href="#/shop">Browse all products</a></div>`}`);
  $('#sf', ctx.view).addEventListener('submit', (e) => { e.preventDefault(); go('/search?q=' + encodeURIComponent($('#q').value.trim())); });
  $('#req')?.addEventListener('click', () => { cart.add({ name: q, unit: 'piece', qty: 1, note: 'Requested item (not in the catalogue)' }); toast('Added as a request.', 'success'); go('/cart'); });
  bindProductActions(ctx.view, products);
}

export async function cartPage(ctx) {
  const draw = () => {
    const items = cart.get();
    ctx.render(h`<h1>My order</h1>
    ${items.length ? h`<div class="grid" style="gap:10px">${items.map((i) => h`<div class="card row between" data-k="${i.key}">
      <div style="flex:1;min-width:180px"><b>${i.name}</b><br><span class="small muted">${i.unit}${i.market ? ' &middot; ' + marketName(i.market) : ''}</span>
        <input class="note" placeholder="Note for this item (optional)" value="${i.note}" aria-label="Note for ${i.name}" style="margin-top:6px"></div>
      <div class="qty"><button data-d="-1" aria-label="Less">&minus;</button><input class="q" type="number" min="0.5" step="0.5" value="${i.qty}" aria-label="Quantity of ${i.name}"><button data-d="1" aria-label="More">+</button></div>
      <button class="btn ghost sm" data-rm>Remove</button></div>`)}</div>
      <p class="center" style="margin-top:18px"><a class="btn ghost" href="#/shop">Add more items</a> <a class="btn" href="#/review">Review order</a></p>`
      : h`<div class="card center"><h3>Your order is empty</h3><p>Browse our products and add what you need.</p><a class="btn" href="#/shop">Browse products</a></div>`}
    <details class="card" style="margin-top:18px"><summary><b>Request an item that is not in the catalogue</b></summary>
      <form id="cf" class="field-row"><div><label for="cn">Item name</label><input id="cn" required></div>
      <div><label for="cq">Quantity</label><input id="cq" type="number" min="0.5" step="0.5" value="1" required></div>
      <div><label for="cu">Unit</label><select id="cu">${UNITS.map((u) => `<option>${u}</option>`).joinRaw()}</select></div>
      <div><label for="cm">Where to buy</label><select id="cm"><option value="">Not sure</option>${state.markets.map((m) => `<option value="${esc(m.key)}">${esc(m.name)}</option>`).joinRaw()}</select></div>
      <div style="align-self:end"><button class="btn navy" type="submit">Add to my order</button></div></form></details>`);
    $('#cf')?.addEventListener('submit', (e) => {
      e.preventDefault();
      cart.add({ name: $('#cn').value.trim(), qty: Number($('#cq').value) || 1, unit: $('#cu').value, market: $('#cm').value, note: 'Requested item' });
      draw();
    });
  };
  draw();
  on(ctx.view, 'click', '.qty [data-d]', (e, b) => {
    const k = b.closest('[data-k]').dataset.k; const i = cart.get().find((x) => x.key === k);
    cart.setQty(k, (Number(i.qty) || 1) + Number(b.dataset.d)); draw();
  });
  on(ctx.view, 'change', '.q', (e, inp) => { cart.setQty(inp.closest('[data-k]').dataset.k, inp.value); draw(); });
  on(ctx.view, 'change', '.note', (e, inp) => { const l = cart.get(); const it = l.find((x) => x.key === inp.closest('[data-k]').dataset.k); if (it) { it.note = inp.value; cart.save(l); } });
  on(ctx.view, 'click', '[data-rm]', (e, b) => { cart.remove(b.closest('[data-k]').dataset.k); draw(); });
}

// ---------- creating the order ----------
export async function submitOrder(p) {
  const { data: order, error } = await sb.from('orders').insert(p.order).select().single();
  if (error) throw error;
  const rows = p.items.map((i) => ({ order_id: order.id, item_name: i.name, product_id: i.product_id, quantity: i.qty, unit: i.unit, market: i.market || null, note: i.note || null }));
  const r = await sb.from('order_items').insert(rows);
  if (r.error) throw r.error;
  return order;
}
queue.register('order', submitOrder);

export async function review(ctx) {
  const items = cart.get();
  if (!items.length) { go('/cart'); return; }
  const c = state.customer;
  const markets = [...new Set(items.map((i) => i.market).filter(Boolean))];
  const { data: loy } = await sb.rpc('my_loyalty');
  const disc = loy ? Number(loy.discount) : 0;
  const fee = feeFor(markets, disc);
  const collection = flag('collection_enabled');
  ctx.render(h`<h1>Review your order</h1>
  <div class="grid g2"><div>
    <div class="card"><h3>Items</h3>${items.map((i) => h`<div class="row between" style="border-bottom:1px solid var(--line);padding:6px 0"><span>${i.name}${i.note ? h` <span class="small muted">(${i.note})</span>` : ''}</span><b>${num(i.qty)} ${i.unit}</b></div>`)}<p><a href="#/cart">Change items</a></p></div>
    ${flag('show_fee_estimate', 'on') ? h`<div class="summary" style="margin-top:14px"><b>Estimated service fee: ${markets.some((m) => ['mitundu', 'town'].includes(m)) ? mwk(fee.total) : 'to be confirmed'}</b>
      ${disc ? h`<br><span class="small">Includes your ${disc}% loyalty discount.</span>` : ''}
      <br><span class="small">This is an estimate. The business confirms the final fee and the price of the goods before buying. The goods are paid separately.</span></div>` : ''}
  </div>
  <form class="card" id="f"><h3>Your details</h3>
    <p class="small muted">Name: <b>${c.name}</b> &middot; Phone: <b>${c.phone || 'not set'}</b> &middot; <a href="#/account/profile/edit">Edit</a></p>
    ${collection ? h`<label>How do you want to receive it?</label><label class="check"><input type="radio" name="ct" value="delivery" checked> Delivery</label><label class="check"><input type="radio" name="ct" value="collection"> Collection</label>` : ''}
    <label for="dp">Delivery place or directions</label><input id="dp" required value="${c.default_delivery_place || ''}" placeholder="e.g. LUANAR hostel name, Bunda trading centre">
    <div class="field-row"><div><label for="dd">Preferred date</label><input id="dd" type="date" required min="${isoDate()}" value="${nextSaturday()}"></div>
    <div><label for="pm">How you plan to pay</label><select id="pm">${Object.entries(PAY_LABEL).map(([k, v]) => `<option value="${k}">${v}</option>`).joinRaw()}</select></div></div>
    <label class="check"><input type="checkbox" id="ur"> This order is urgent</label>
    <label for="nt">Note for the business (optional)</label><textarea id="nt"></textarea>
    <div class="notice" style="margin-top:12px">No online payment. You pay the business directly, outside the app. ${flag('whatsapp_handoff', 'on') ? 'On the next screen we prepare a WhatsApp message and you press Send.' : ''} Your order is only confirmed when the business confirms it.</div>
    <p class="err" id="msg" role="alert"></p>
    <button class="btn block" type="submit" style="margin-top:10px">Confirm and continue</button></form></div>`);
  $('#f', ctx.view).addEventListener('submit', async (e) => {
    e.preventDefault();
    await guard($('button[type=submit]', e.target), async () => {
      const payload = {
        order: { customer_id: c.id, markets, delivery_place: $('#dp').value.trim(), delivery_date: $('#dd').value, urgent: $('#ur').checked,
          collection_type: ($('input[name=ct]:checked') || { value: 'delivery' }).value, payment_method: $('#pm').value, notes: $('#nt').value.trim() || null },
        items,
      };
      if (!navigator.onLine) { queue.add('order', payload); cart.clear(); toast('You are offline. Your order will be saved when you are back online.'); go('/account/orders'); return; }
      const order = await submitOrder(payload);
      cart.clear();
      go('/handoff/' + order.id);
    });
  });
}

export function orderMessage(o, items) {
  const c = state.customer;
  return [
    'Hello Bweretsa Express, I would like to order:',
    ...items.map((i, n) => `${n + 1}. ${i.item_name} - ${num(i.quantity)} ${i.unit}${i.note ? ' (' + i.note + ')' : ''}`),
    '', `Order reference: ${o.order_code}`, `Name: ${c.name}`, `Phone: ${c.phone || ''}`,
    `${o.collection_type === 'collection' ? 'Collection' : 'Delivery'}: ${o.delivery_place} on ${fmtDate(o.delivery_date)}`,
    o.notes ? `Note: ${o.notes}` : '',
  ].filter((x) => x !== '').join('\n');
}

export async function handoff(ctx) {
  const [o, it] = await Promise.all([sb.from('orders').select('*').eq('id', ctx.params.id).maybeSingle(), sb.from('order_items').select('*').eq('order_id', ctx.params.id).order('created_at')]);
  if (!o.data) { ctx.render(h`<div class="card center"><h2>Order not found</h2><a class="btn" href="#/account/orders">My orders</a></div>`); return; }
  const order = o.data, items = it.data || [];
  const wa = flag('whatsapp_handoff', 'on') && setting('whatsapp_order_number');
  ctx.render(h`<div class="narrow"><h1>Send your order</h1>
  <div class="card"><p>Your order <b>${order.order_code}</b> is saved in the app as <span class="badge st-new">Pending</span>. It is <b>not confirmed</b> until the business confirms it.</p>
  <h3>Your order</h3>${itemsTable(items)}</div>
  ${wa ? h`<div class="card" style="margin-top:14px"><h3>Step 2: send it on WhatsApp</h3>
    <p>We prepared the message for you. WhatsApp opens with your order ready. <b>Press Send</b> in WhatsApp. If you do not press Send, the business will not receive your order message.</p>
    <a class="btn green block" id="wa" target="_blank" rel="noopener" href="${waLink(setting('whatsapp_order_number'), orderMessage(order, items))}">Send order on WhatsApp</a></div>` : ''}
  <div class="card" style="margin-top:14px"><h3>What happens next</h3><ol><li>The business checks your order and confirms prices and delivery.</li><li>You follow the progress in the app: Pending, Bought, In Transit, Delivered.</li><li>You pay the business directly when the order is confirmed or delivered. Do not pay before the business confirms.</li></ol>
  <a class="btn navy block" href="#/sent/${order.id}">${wa ? 'I have sent it' : 'Continue'}</a></div></div>`);
}

export async function sent(ctx) {
  const { data: o } = await sb.from('orders').select('*').eq('id', ctx.params.id).maybeSingle();
  if (!o) { go('/account/orders'); return; }
  ctx.render(h`<div class="narrow center"><div class="card"><div style="font-size:3rem">&#9989;</div><h1>Order saved</h1>
  <p>Order <b>${o.order_code}</b></p><p><span class="badge st-new">Pending</span></p><p>${statusText(o)}</p>
  <p class="small muted">The business will confirm your order. Prices and delivery times are confirmed by the business.</p>
  <div class="row" style="justify-content:center"><a class="btn" href="#/account/orders/${o.id}">Track this order</a><a class="btn ghost" href="#/shop">Continue shopping</a></div></div></div>`);
}
