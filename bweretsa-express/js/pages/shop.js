// Shopping: catalogue, search, product, cart, review order, WhatsApp hand-off.
import { sb, state, h, raw, esc, $, $$, on, go, num, fmtDate, toast, guard, cart, queue, nextSaturday, isoDate, waLink, UNITS, PAY_LABEL, AVAIL_LABEL, debounce } from '../lib.js?v=35';
import { setting, flag, marketName } from '../data.js?v=35';
import { productCard, bindProductActions, itemsTable, statusText } from './shared.js?v=35';
import { mergeCatalogue } from '../catalog.js?v=35';
import { apiUrl } from '../config.js?v=35';

async function loadCatalogue() {
  if (!sb || !navigator.onLine) return mergeCatalogue([], []);
  try {
    const [c, p] = await Promise.all([
      sb.from('categories').select('*').eq('active', true).order('sort'),
      sb.from('products').select('*').eq('active', true).order('sort').order('name'),
    ]);
    return mergeCatalogue(c.error ? [] : (c.data || []), p.error ? [] : (p.data || []));
  } catch {
    return mergeCatalogue([], []);
  }
}

async function renderCatalogue(ctx, catId) {
  const { categories, products } = await loadCatalogue();
  const initialQ = (ctx.query.q || '').trim();
  const cat = categories.find((c) => c.id === catId);

  const draw = (qText = initialQ) => {
    const q = qText.trim();
    const ql = q.toLowerCase();
    const base = catId ? products.filter((p) => p.category_id === catId) : products;
    const list = q ? base.filter((p) => (p.name + ' ' + (p.description || '')).toLowerCase().includes(ql)) : base;
    ctx.render(h`<h1>${cat ? cat.name : 'Shop'}</h1>
    <form id="sf" class="row" style="margin:0 0 14px">
      <input id="q" type="search" value="${q}" placeholder="Search all products..." aria-label="Search products" style="flex:1;min-width:190px">
      <button class="btn navy" type="submit">Search</button>
      ${q ? h`<button class="btn ghost sm" type="button" id="clrQ">Clear</button>` : ''}
    </form>

    <section id="shopCategories" style="margin-bottom:18px">
      <div class="row between" style="margin-bottom:8px"><h2 style="margin:0">Categories</h2>${catId ? h`<a href="#/shop">All categories</a>` : ''}</div>
      <div class="chips" style="margin-bottom:10px">
        <a class="chip ${catId ? '' : 'active'}" href="#/shop">All products</a>
        ${categories.map((c) => h`<a class="chip ${c.id === catId ? 'active' : ''}" href="#/shop/c/${c.id}">${c.name}</a>`)}
      </div>
      ${!catId && !q && categories.length ? h`<div class="grid g3">${categories.map((c) => h`<a class="card catcard" href="#/shop/c/${c.id}">${c.image_url ? h`<img src="${c.image_url}" alt="${c.name}">` : h`<span style="font-size:1.8rem">&#128717;</span>`}<span>${c.name}</span></a>`)}</div>` : ''}
    </section>

    <section id="shopProducts">
      <div class="row between" style="margin-bottom:8px">
        <h2 style="margin:0">${q ? `Results for "${q}"` : cat ? cat.name : 'All products'}</h2>
        <span class="small muted">${list.length} item${list.length === 1 ? '' : 's'}</span>
      </div>
      ${list.length ? h`<div class="grid g3">${list.map(productCard)}</div>`
        : h`<div class="card center"><p>${q ? `No products found for "${q}".` : 'No products in this category yet.'} You can customize your order right below.</p>${q ? h`<button class="btn sm" type="button" id="reqSearched">Add "${q}" as custom order</button>` : ''}</div>`}
    </section>

    <section class="card" id="shopCustomOrder" style="margin-top:22px;border:2px solid var(--orange)">
      <h2 style="margin:0 0 4px">Customize your order</h2>
      <p class="small muted" style="margin:0 0 12px">Need something not included in the categories above? Type it here and add it straight to your cart.</p>
      <form id="shopCf" class="field-row">
        <div><label for="scn">Item name</label><input id="scn" value="${!list.length && q ? q : ''}" placeholder="e.g. Green maize, soap, cables" required></div>
        <div><label for="scq">Quantity</label><input id="scq" type="number" min="0.5" step="0.5" value="1" required></div>
        <div><label for="scu">Unit</label><select id="scu">${UNITS.map((u) => `<option>${u}</option>`).joinRaw()}</select></div>
        <div><label for="scm">Where to buy</label><select id="scm"><option value="">Not sure</option>${state.markets.map((m) => `<option value="${esc(m.key)}">${esc(m.name)}</option>`).joinRaw()}</select></div>
        <div style="align-self:end"><button class="btn" type="submit">Add to cart</button></div>
      </form>
    </section>

    <p class="center" style="margin-top:18px"><a class="btn navy" href="#/cart">Open Cart (${cart.count()})</a></p>`);

    $('#sf', ctx.view)?.addEventListener('submit', (e) => {
      e.preventDefault();
      draw($('#q', ctx.view).value);
    });
    $('#clrQ', ctx.view)?.addEventListener('click', () => draw(''));
    $('#reqSearched', ctx.view)?.addEventListener('click', () => {
      cart.add({ name: q, unit: 'piece', qty: 1, note: 'Custom order (not in categories)' });
      toast(`${q} added to your cart.`, 'success');
      draw(q);
    });
    $('#shopCf', ctx.view)?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#scn', ctx.view).value.trim();
      if (!name) return;
      cart.add({ name, qty: Number($('#scq', ctx.view).value) || 1, unit: $('#scu', ctx.view).value, market: $('#scm', ctx.view).value, note: 'Custom order' });
      toast(`${name} added to your cart.`, 'success');
      draw(q);
    });
    bindProductActions(ctx.view, products);
  };

  draw(initialQ);
}
export const shop = (ctx) => renderCatalogue(ctx, null);
export const category = (ctx) => renderCatalogue(ctx, ctx.params.id);

export async function product(ctx) {
  const { categories, products } = await loadCatalogue();
  const p = products.find((x) => x.id === ctx.params.id);
  if (!p || !p.active) { ctx.render(h`<div class="card center"><h2>Product not found</h2><a class="btn" href="#/shop">Back to Shop</a></div>`); return; }
  const cat = p.category_id ? categories.find((c) => c.id === p.category_id) : null;
  const rel = p.category_id ? products.filter((x) => x.category_id === p.category_id && x.id !== p.id).slice(0, 3) : [];
  const out = p.availability === 'out';
  ctx.render(h`<p><a href="#/shop">&larr; Back to Shop</a></p>
  <div class="grid g2"><div>${p.image_url ? h`<img class="thumb" src="${p.image_url}" alt="${p.name}" style="aspect-ratio:1/1">` : h`<div class="noimg" style="height:260px;border-radius:12px" aria-hidden="true">&#128722;</div>`}</div>
  <div class="card"><h1>${p.name}</h1>
    <p><span class="badge av-${p.availability}">${AVAIL_LABEL[p.availability]}</span> ${cat ? h`<span class="pill">${cat.name}</span>` : ''}</p>
    <p>${p.description || ''}</p>
    <p class="small muted">${p.unit ? 'Sold by: ' + p.unit : ''}${p.market ? ' · Bought at: ' + marketName(p.market) : ''}</p>
    <p class="small muted"><b>Price &amp; delivery:</b> Discussed directly in your order chat after you add your items.</p>
    <label for="qty">Quantity${p.unit ? ' (' + p.unit + ')' : ''}</label>
    <div class="qty"><button type="button" data-d="-1" aria-label="Less">&minus;</button><input id="qty" type="number" min="0.5" step="0.5" value="1"><button type="button" data-d="1" aria-label="More">+</button></div>
    <p style="margin-top:14px"><button class="btn block" id="add" ${out ? 'disabled' : ''}>${out ? 'Out of stock' : 'Add to order'}</button></p></div></div>
  ${rel.length ? h`<h2 style="margin-top:24px">More like this</h2><div class="grid g3">${rel.map(productCard)}</div>` : ''}`);
  on(ctx.view, 'click', '.qty [data-d]', (e, b) => { const i = $('#qty'); i.value = Math.max(0.5, (Number(i.value) || 1) + Number(b.dataset.d)); });
  $('#add')?.addEventListener('click', () => {
    cart.add({ product_id: p.is_catalog ? null : p.id, name: p.name, unit: p.unit || 'piece', qty: Number($('#qty').value) || 1, market: p.market || '', image: p.image_url || '' });
    toast(`${p.name} added to your cart.`, 'success');
  });
  bindProductActions(ctx.view, rel);
}

export async function search(ctx) {
  const q = (ctx.query.q || '').trim();
  go(q ? '/shop?q=' + encodeURIComponent(q) : '/shop');
}

export async function cartPage(ctx) {
  const draw = () => {
    const items = cart.get();
    const c = state.customer;
    const collection = flag('collection_enabled');
    const markets = [...new Set(items.map((i) => i.market).filter(Boolean))];

    ctx.render(h`<h1>My orders</h1>
    <p class="small muted" style="margin-top:-8px">Your cart — orders you have not confirmed or sent yet.</p>

    ${items.length ? h`<div class="grid" style="gap:10px">${items.map((i) => h`<div class="card row between" data-k="${i.key}">
      <div style="flex:1;min-width:180px"><b>${i.name}</b><br><span class="small muted">${i.unit}${i.market ? ' · ' + marketName(i.market) : ''}</span>
        <input class="note" placeholder="Note for this item (optional)" value="${i.note}" aria-label="Note for ${i.name}" style="margin-top:6px"></div>
      <div class="qty"><button type="button" data-d="-1" aria-label="Less">&minus;</button><input class="q" type="number" min="0.5" step="0.5" value="${i.qty}" aria-label="Quantity of ${i.name}"><button type="button" data-d="1" aria-label="More">+</button></div>
      <button type="button" class="btn ghost sm" data-rm>Remove</button></div>`)}</div>
      <p style="margin-top:12px"><a class="btn ghost sm" href="#/shop">+ Add more from Shop</a></p>`
      : h`<div class="card center"><h3>Your cart is empty</h3><p>Open Shop to pick items, or add a custom order below.</p><a class="btn" href="#/shop">Open Shop</a></div>`}

    <section class="card" style="margin-top:18px;border:2px solid var(--orange)">
      <h2 style="margin:0 0 4px">Add order not included in the categories</h2>
      <p class="small muted" style="margin:0 0 10px">Type anything you need that was not listed in Shop.</p>
      <form id="cf" class="field-row">
        <div><label for="cn">Item name</label><input id="cn" placeholder="e.g. Green maize, soap, cables" required></div>
        <div><label for="cq">Quantity</label><input id="cq" type="number" min="0.5" step="0.5" value="1" required></div>
        <div><label for="cu">Unit</label><select id="cu">${UNITS.map((u) => `<option>${u}</option>`).joinRaw()}</select></div>
        <div><label for="cm">Where to buy</label><select id="cm"><option value="">Not sure</option>${state.markets.map((m) => `<option value="${esc(m.key)}">${esc(m.name)}</option>`).joinRaw()}</select></div>
        <div style="align-self:end"><button class="btn navy" type="submit">Add to my order</button></div>
      </form>
    </section>

    ${items.length ? (state.session && c ? h`
      <form class="card" id="sendOrderForm" style="margin-top:18px">
        <h2 style="margin:0 0 6px">Delivery details &amp; send order</h2>
        <p class="small muted" style="margin-top:0">Name: <b>${c.name}</b> &middot; Phone: <b>${c.phone || 'not set'}</b> &middot; <a href="#/account/profile/edit">Edit</a></p>
        ${collection ? h`<label>How do you want to receive it?</label><label class="check"><input type="radio" name="ct" value="delivery" checked> Delivery</label><label class="check"><input type="radio" name="ct" value="collection"> Collection</label>` : ''}
        <label for="dp">Delivery place or directions</label>
        <input id="dp" required value="${c.default_delivery_place || ''}" placeholder="e.g. LUANAR hostel name, Bunda trading centre">
        <div class="field-row">
          <div><label for="dd">Preferred date</label><input id="dd" type="date" required min="${isoDate()}" value="${nextSaturday()}"></div>
          <div><label for="pm">How you plan to pay</label><select id="pm">${Object.entries(PAY_LABEL).map(([k, v]) => `<option value="${k}">${v}</option>`).joinRaw()}</select></div>
        </div>
        <label class="check"><input type="checkbox" id="ur"> This order is urgent</label>
        <label for="nt">Note for the business (optional)</label>
        <textarea id="nt" placeholder="Extra instructions, size, colour, directions..."></textarea>
        <div class="notice" style="margin-top:12px"><b>No online payment.</b> After you tap Send order, you can tap <b>Chat with Owner</b> right away to confirm details and discuss pricing for this order.</div>
        <p class="err" id="msg" role="alert"></p>
        <button class="btn block" type="submit" style="margin-top:10px">Send order</button>
      </form>
    ` : h`
      <div class="card center" style="margin-top:18px">
        <h3 style="margin-top:0">Ready to send your order?</h3>
        <p>Sign in so we know where to deliver and so you can chat with the owner about your order.</p>
        <a class="btn" href="#/login?next=%2Fcart">Sign in to send order</a>
      </div>
    `) : ''}`);

    $('#cf', ctx.view)?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#cn', ctx.view).value.trim();
      if (!name) return;
      cart.add({ name, qty: Number($('#cq', ctx.view).value) || 1, unit: $('#cu', ctx.view).value, market: $('#cm', ctx.view).value, note: 'Custom order' });
      toast(`${name} added to your order.`, 'success');
      draw();
    });

    $('#sendOrderForm', ctx.view)?.addEventListener('submit', async (e) => {
      e.preventDefault();
      await guard($('button[type=submit]', e.target), async () => {
        const currentItems = cart.get();
        if (!currentItems.length) return;
        const payload = {
          order: {
            customer_id: c.id,
            markets,
            delivery_place: $('#dp', ctx.view).value.trim(),
            delivery_date: $('#dd', ctx.view).value,
            urgent: $('#ur', ctx.view).checked,
            collection_type: ($('input[name=ct]:checked', ctx.view) || { value: 'delivery' }).value,
            payment_method: $('#pm', ctx.view).value,
            notes: $('#nt', ctx.view).value.trim() || null,
          },
          items: currentItems,
        };
        if (!navigator.onLine) {
          queue.add('order', payload);
          cart.clear();
          toast('You are offline. Your order will be sent automatically when you are back online.');
          go('/account/orders');
          return;
        }
        const order = await submitOrder(payload);
        cart.clear();
        go('/sent/' + order.id);
      });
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

// ---------- creating the order (inside the app, notifies owner via email) ----------
async function notifyOwnerEmail(orderId) {
  try {
    const token = state.session?.access_token;
    if (!token) return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000);
    try {
      const sendReq = (tok) => fetch(apiUrl('/api/notify-order'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + tok,
        },
        body: JSON.stringify({ orderId }),
        signal: ctrl.signal,
      });
      let res = await sendReq(token);
      if (res.status === 401 && sb) {
        const { data: sd } = await sb.auth.refreshSession().catch(() => ({ data: null }));
        if (sd?.session?.access_token) {
          state.session = sd.session;
          res = await sendReq(sd.session.access_token);
        }
      }
      return await res.json().catch(() => null);
    } finally {
      clearTimeout(timer);
    }
  } catch { return null; /* order is already saved safely in Supabase */ }
}

export async function submitOrder(p) {
  const { data: order, error } = await sb.from('orders').insert(p.order).select().single();
  if (error) throw error;
  const isUuid = (v) => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
  const rows = p.items.map((i) => ({ order_id: order.id, item_name: i.name, product_id: isUuid(i.product_id) ? i.product_id : null, quantity: i.qty, unit: i.unit, market: i.market || null, note: i.note || null }));
  const r = await sb.from('order_items').insert(rows);
  if (r.error) throw r.error;
  await notifyOwnerEmail(order.id);
  return order;
}
queue.register('order', submitOrder);

export async function review() {
  go('/cart');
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
  go('/sent/' + ctx.params.id);
}

export async function sent(ctx) {
  const { data: o } = await sb.from('orders').select('*').eq('id', ctx.params.id).maybeSingle();
  if (!o) { go('/account/orders'); return; }
  const { data: it } = await sb.from('order_items').select('*').eq('order_id', ctx.params.id).order('created_at');
  ctx.render(h`<div class="narrow center"><div class="card"><div style="font-size:3rem">&#9989;</div><h1>Order sent!</h1>
  <p>Order <b>${o.order_code}</b></p><p><span class="badge st-new">Pending</span></p>
  <p>Your order has been received and we have been notified. Tap <b>Chat with Owner</b> below to discuss this order directly, or check <b>Orders</b> anytime to track delivery.</p>
  <div style="text-align:left;margin:14px 0">${itemsTable(it || [])}</div>
  <div class="row" style="justify-content:center;margin-top:14px">
    <a class="btn" href="#/account/orders/${o.id}?chat=1">&#128172; Chat with Owner</a>
    <a class="btn navy" href="#/account/orders/${o.id}">Track order</a>
    <a class="btn ghost" href="#/shop">Open Shop</a>
  </div>
  <p class="small muted" style="margin-top:12px">Need quick help? You can also <a href="#/help">visit Help</a> to ask a question on WhatsApp.</p></div></div>`);
}
