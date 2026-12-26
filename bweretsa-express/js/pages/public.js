// Public pages: welcome, how it works, help, legal, login and registration.
import { sb, state, h, raw, esc, $, $$, on, go, mwk, num, fmtDate, toast, guard, errMsg, cart, STATUS_LABEL } from '../lib.js';
import { setting, flag, introVideo, parseVideoLink, feeFor, marketName, fareMode, feeShare } from '../data.js';
import { routeCosts, marketFees, waNumber } from '../pricing.js';
import { stars, productCard, bindProductActions, statusText } from './shared.js';
import { SITE_NAME, TAGLINE, SLOGAN } from '../config.js';

// ---------- introduction video (loads only after a tap, never plays by itself) ----------
export function videoBlock(v, { heading = true } = {}) {
  if (!v) return '';
  const yt = v.kind === 'link' ? parseVideoLink(v.url) : null;
  const poster = v.poster || (yt && yt.provider === 'youtube' ? `https://i.ytimg.com/vi/${yt.id}/hqdefault.jpg` : '');
  return h`<div class="card" data-video-card>
    ${heading ? h`<h2>${v.title}</h2>` : ''}${v.description ? h`<p class="muted">${v.description}</p>` : ''}
    <div class="video-box" data-kind="${v.kind}" data-url="${v.url}" data-poster="${v.poster || ''}">
      ${poster ? h`<img class="poster" src="${poster}" alt="" loading="lazy">` : ''}
      <button class="play" aria-label="Play the video">&#9654;</button>
    </div>
    <p class="small muted" data-size>${v.kind === 'file' ? 'This video uses mobile data when you play it.' : 'The video loads only after you tap play.'}</p>
    ${v.transcript ? h`<details class="transcript"><summary>Read the words of the video</summary><p style="white-space:pre-wrap">${v.transcript}</p></details>` : ''}
  </div>`;
}
export function bindVideo(root) {
  $$('.video-box', root).forEach(async (box) => {
    if (box.dataset.kind === 'file') {
      try { const r = await fetch(box.dataset.url, { method: 'HEAD' }); const len = Number(r.headers.get('content-length')); if (len) { const el = box.parentElement.querySelector('[data-size]'); if (el) el.textContent = `This video file is about ${(len / 1048576).toFixed(1)} MB and uses mobile data when you play it.`; } } catch { /* ignore */ }
    }
  });
  on(root, 'click', '.video-box .play', (e, btn) => {
    const box = btn.closest('.video-box'); const url = box.dataset.url;
    if (box.dataset.kind === 'file') {
      box.innerHTML = `<video controls autoplay playsinline preload="none" src="${esc(url)}" ${box.dataset.poster ? `poster="${esc(box.dataset.poster)}"` : ''}></video>`; return;
    }
    const p = parseVideoLink(url);
    if (p && p.provider === 'youtube') box.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${p.id}?autoplay=1&rel=0" title="Introduction video" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
    else if (p && p.provider === 'vimeo') box.innerHTML = `<iframe src="https://player.vimeo.com/video/${p.id}?autoplay=1" title="Introduction video" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
    else box.innerHTML = `<p style="color:#fff;padding:20px"><a style="color:#fff" href="${esc(url)}" target="_blank" rel="noopener">Open the video</a></p>`;
  });
}

// ---------- fee calculator ----------
export function calculator() {
  const f = marketFees(state.fares, fareMode(), feeShare());
  return h`<div class="card" id="calc"><h3>How much is my service fee?</h3>
    <p class="small muted">The fee is half of the transport cost. The goods are paid separately. The owner confirms the final amount.</p>
    <label class="check"><input type="checkbox" value="mitundu" checked> Items bought at Mitundu Market (fee ${mwk(f.mitundu)})</label>
    <label class="check"><input type="checkbox" value="town"> Items bought in Lilongwe Town (fee ${mwk(f.town)})</label>
    <p style="font-size:1.4rem;margin:8px 0"><b id="calcTotal">${mwk(f.mitundu)}</b> <span class="muted small">estimated service fee for a new customer</span></p>
    <p class="small muted">Regular customers get a discount of 5% to 15% on the fee.</p></div>`;
}
export function bindCalculator(root) {
  const box = $('#calc', root); if (!box) return;
  box.addEventListener('change', () => { $('#calcTotal', box).textContent = mwk(feeFor($$('input:checked', box).map((i) => i.value)).total); });
}

// ---------- home: welcome screen for visitors, dashboard for signed-in customers ----------
export async function home(ctx) {
  if (state.session && state.customer) return dashboard(ctx);
  const [prod, rev, rating, part] = await Promise.all([
    sb.from('products').select('*').eq('active', true).neq('availability', 'out').order('sort').limit(6),
    sb.from('public_reviews').select('*').order('created_at', { ascending: false }).limit(3),
    sb.from('public_rating').select('*').maybeSingle(),
    sb.from('partners').select('business_name').eq('show_publicly', true),
  ]);
  const products = prod.data || [], reviews = rev.data || [], r = rating.data, partners = part.data || [];
  const v = introVideo();
  ctx.render(h`
  <section class="hero" style="margin:-18px -16px 0;padding-left:16px;padding-right:16px"><div class="hero-grid">
    <div><h1>${TAGLINE}</h1>
      <p>Bweretsa Express buys what you need at Mitundu Market and in Lilongwe Town and brings it to you in Bunda. Browse, prepare your order, and track it in the app.</p>
      <div class="row"><a class="btn" href="#/how">Get started</a><a class="btn ghost" href="#/login">Sign in</a><a class="btn ghost" href="#/shop">Browse products</a></div>
      ${r && r.total > 0 ? h`<p style="margin-top:14px">${stars(r.average)} <b>${r.average}</b> from ${r.total} rating${r.total == 1 ? '' : 's'}</p>` : ''}
    </div><img src="logo-mark.svg" alt="Bweretsa Express"></div></section>
  <section class="block"><h2 class="center">How it works</h2><div class="grid g3 steps" style="margin-top:22px">
    <div class="card"><h3>Browse</h3><p>Look through our products and add what you need.</p></div>
    <div class="card"><h3>Prepare your order</h3><p>Check the items, quantities and your delivery place.</p></div>
    <div class="card"><h3>${flag('whatsapp_handoff', 'on') ? 'Send it on WhatsApp' : 'Send it'}</h3><p>${flag('whatsapp_handoff', 'on') ? 'We prepare the message. You press Send in WhatsApp.' : 'Send your order and follow it in the app.'}</p></div></div></section>
  ${v ? h`<section class="block" id="videoSection">${videoBlock(v)}</section>` : ''}
  ${products.length ? h`<section class="block"><div class="row between"><h2>Featured products</h2><a href="#/shop">See all</a></div><div class="grid g3">${products.map(productCard)}</div></section>` : ''}
  <section class="block"><div class="grid g2"><div>${calculator()}</div>
    <div class="card"><h3>Simple and honest</h3><p>You pay the real price of the goods, plus a small service fee. The service fee is half of the transport cost. Prices and delivery times are confirmed by the business before buying.</p>
    <p><b>No online payment.</b> You pay the business directly, outside the app.</p><p><a href="#/prices">See all prices</a></p></div></div></section>
  ${reviews.length ? h`<section class="block"><h2>What customers say</h2><div class="grid g3">${reviews.map((x) => h`<div class="card quote">${stars(x.rating)}<p>${x.comment || ''}</p><b>${x.first_name}</b></div>`)}</div><p><a href="#/stories">More customer stories</a></p></section>` : ''}
  ${partners.length ? h`<section class="block"><h2>Businesses we serve</h2><p>${partners.map((p) => p.business_name).join(' · ')}</p></section>` : ''}`);
  bindVideo(ctx.view); bindCalculator(ctx.view); bindProductActions(ctx.view, products);
}

async function dashboard(ctx) {
  const c = state.customer;
  const [cats, prod, ords, loy] = await Promise.all([
    sb.from('categories').select('*').eq('active', true).order('sort'),
    sb.from('products').select('*').eq('active', true).neq('availability', 'out').order('sort').limit(6),
    sb.from('orders').select('*').eq('customer_id', c.id).not('status', 'in', '(delivered,paid,cancelled)').order('created_at', { ascending: false }).limit(3),
    sb.rpc('my_loyalty'),
  ]);
  const categories = cats.data || [], products = prod.data || [], active = ords.data || [], l = loy.data;
  const first = (c.name || '').split(' ')[0];
  ctx.render(h`<h1>Hello, ${first}</h1>
  <form id="sf" class="row" style="margin-bottom:12px"><input id="q" type="search" placeholder="Search for a product" aria-label="Search products" style="flex:1;min-width:200px"><button class="btn" type="submit">Search</button></form>
  ${categories.length ? h`<div class="chips">${categories.map((x) => h`<a class="chip" href="#/shop/c/${x.id}">${x.name}</a>`)}</div>` : ''}
  <h2>Your active orders</h2>
  ${active.length ? h`<div class="grid g3">${active.map((o) => h`<a class="card" href="#/account/orders/${o.id}" style="text-decoration:none;color:inherit"><b>${o.order_code}</b> <span class="badge st-${o.status}">${STATUS_LABEL[o.status]}</span><p class="small muted">${statusText(o)}</p></a>`)}</div>`
    : h`<div class="card"><p>You have no active orders. <a href="#/shop">Browse products</a> to start one.</p></div>`}
  ${l ? h`<p class="small muted" style="margin-top:10px">Loyalty level: <b>${l.level}</b>${l.discount ? ` (${l.discount}% off the service fee)` : ''}${l.orders_to_next ? ` &middot; ${l.orders_to_next} more completed order(s) to reach ${l.next_level}` : ''}</p>` : ''}
  <div class="row between" style="margin-top:18px"><h2>Featured products</h2><a href="#/shop">See all</a></div>
  <div class="grid g3">${products.map(productCard)}</div>
  <div class="card" style="margin-top:18px"><h3>Need help?</h3><p>Ask a question or report an order issue.</p><a class="btn ghost" href="#/account/messages">Chat with us</a> <a class="btn ghost" href="#/help">Help and questions</a></div>`);
  $('#sf', ctx.view).addEventListener('submit', (e) => { e.preventDefault(); go('/search?q=' + encodeURIComponent($('#q').value.trim())); });
  bindProductActions(ctx.view, products);
}

export async function how(ctx) {
  const f = marketFees(state.fares, fareMode(), feeShare());
  const v = introVideo(); const wa = flag('whatsapp_handoff', 'on');
  ctx.render(h`<h1>How it works</h1>
  <div class="grid g3 steps" style="margin:26px 0"><div class="card"><h3>1. Browse products</h3><p>Look through the catalogue by category, or search for what you need.</p></div>
  <div class="card"><h3>2. Prepare your order</h3><p>Choose quantities, check your delivery place, and review everything before you send it.</p></div>
  <div class="card"><h3>3. ${wa ? 'Send it on WhatsApp' : 'Send your order'}</h3><p>${wa ? 'We prepare the WhatsApp message for you. You press Send. The business then confirms your order and updates you in the app.' : 'The business confirms your order and updates you in the app.'}</p></div></div>
  <div class="grid g2"><div class="card"><h3>What to expect</h3><ul><li>Prices and delivery times are confirmed by the business. We do not promise a price or a time before it is confirmed.</li><li>There is <b>no online payment</b>. You pay the business directly, outside the app.</li><li>You can follow your order: Pending, Bought, In Transit, Delivered.</li></ul></div>
  <div class="card"><h3>Where and when</h3><p>We buy at <b>Mitundu Market</b>, in <b>Lilongwe Town</b> and at Waka Waka Market on the way to Town. The usual working day is <b>Saturday</b>.</p><p>Service fee: half of the transport cost. Example: <b>${mwk(f.mitundu)}</b> for items from Mitundu and <b>${mwk(f.town)}</b> for items from Town.</p></div></div>
  ${v ? h`<div style="margin-top:18px">${videoBlock(v)}</div>` : ''}
  <p class="center" style="margin-top:22px">${state.session ? h`<a class="btn" href="#/shop">Browse products</a>` : h`<a class="btn" href="#/agree">Continue</a> <a class="btn ghost" href="#/login">I already have an account</a>`}</p>`);
  bindVideo(ctx.view);
}

export async function agree(ctx) {
  ctx.render(h`<div class="narrow"><h1>Before you continue</h1><div class="card">
    <p>To create an account and send orders, Bweretsa Express keeps your <b>name, phone number, email, delivery place, orders and chat messages</b>. We use them only to run your orders and contact you about them.</p>
    <ul><li>Only you and the business staff can see your details.</li><li>We never show your phone number or address publicly.</li><li>You can ask to see, correct or delete your data at any time from your profile.</li><li>The app never takes payments or asks for PINs.</li></ul>
    <p class="small"><a href="#/privacy">Read the full privacy notice</a> &middot; <a href="#/terms">Read the terms of use</a></p>
    <div class="row"><button class="btn" id="yes">Agree and continue</button><button class="btn ghost" id="no">Decline</button></div></div></div>`);
  $('#yes').addEventListener('click', () => { sessionStorage.setItem('bx_agreed', '1'); go('/register'); });
  $('#no').addEventListener('click', () => { toast('You can still browse products without an account.'); go('/shop'); });
}

export async function prices(ctx) {
  const mode = fareMode(), share = feeShare();
  const r = routeCosts(state.fares, mode), f = marketFees(state.fares, mode, share);
  ctx.render(h`<h1>Prices and service fee</h1>
  <div class="grid g2"><div class="card"><h3>What we do</h3><p>${setting('service_notes')}</p></div><div>${calculator()}</div></div>
  <h2 style="margin-top:24px">Service fee</h2>
  <div class="tablewrap"><table><thead><tr><th>Where we buy</th><th class="num">Round trip transport</th><th class="num">Your service fee (half)</th></tr></thead><tbody>
    <tr><td>Mitundu Market</td><td class="num">${mwk(r.route1)}</td><td class="num"><b>${mwk(f.mitundu)}</b></td></tr>
    <tr><td>Lilongwe Town</td><td class="num">${mwk(r.route2)}</td><td class="num"><b>${mwk(f.town)}</b></td></tr></tbody></table></div>
  <p class="small muted">Fees follow the current bus fares and can change. An order with items from both places pays both fees. Pick-up at Waka Waka Market has no extra fee. The goods are paid separately at the real market price.</p>
  <h2>Loyalty discounts</h2>
  <div class="tablewrap"><table><thead><tr><th>Level</th><th>Completed orders in the last 90 days</th><th class="num">Discount on service fee</th></tr></thead><tbody>
    ${state.levels.map((l, i) => h`<tr><td>${l.name}</td><td>${l.min_orders}${state.levels[i + 1] ? ' to ' + (state.levels[i + 1].min_orders - 1) : ' or more'}</td><td class="num">${num(l.discount_percent)}%</td></tr>`)}</tbody></table></div>
  <h2>How to pay</h2><div class="card"><p>${setting('payment_instructions')}</p></div>`);
  bindCalculator(ctx.view);
}

export async function stories(ctx) {
  const [rev, rating, tes, gal] = await Promise.all([
    sb.from('public_reviews').select('*').order('created_at', { ascending: false }).limit(40),
    sb.from('public_rating').select('*').maybeSingle(),
    sb.from('testimonials').select('*').eq('visible', true).order('created_at', { ascending: false }),
    sb.from('gallery').select('*').eq('visible', true).order('created_at', { ascending: false }),
  ]);
  const r = rating.data, reviews = rev.data || [], testimonials = tes.data || [], gallery = gal.data || [];
  ctx.render(h`<h1>Customer stories</h1>
  ${r && r.total > 0 ? h`<p style="font-size:1.2rem">${stars(r.average)} <b>${r.average}</b> average from ${r.total} rating${r.total == 1 ? '' : 's'}</p>` : h`<p class="muted">Ratings will appear here after customers rate their orders.</p>`}
  ${testimonials.length ? h`<div class="grid g3">${testimonials.map((t) => h`<div class="card quote">${t.image_url ? h`<img class="thumb" src="${t.image_url}" alt="${t.display_name}" loading="lazy" style="margin-bottom:8px">` : ''}${t.rating ? stars(t.rating) : ''}<p>${t.quote || ''}</p><b>${t.display_name}</b></div>`)}</div>` : ''}
  ${reviews.length ? h`<h2 style="margin-top:22px">Ratings and comments</h2><div class="grid g3">${reviews.map((x) => h`<div class="card quote">${stars(x.rating)}<p>${x.comment || ''}</p><b>${x.first_name}</b> <span class="small muted">${fmtDate(x.created_at)}</span></div>`)}</div>` : ''}
  ${gallery.length ? h`<h2 style="margin-top:22px">Gallery</h2><div class="grid g3">${gallery.map((g) => h`<figure style="margin:0"><img class="thumb" src="${g.image_url}" alt="${g.title || 'Gallery photo'}" loading="lazy"><figcaption class="small muted">${g.caption || g.title || ''}</figcaption></figure>`)}</div>` : ''}`);
}

export async function partners(ctx) {
  const { data } = await sb.from('partners').select('*').eq('show_publicly', true).order('business_name');
  const list = data || [];
  ctx.render(h`<h1>Partner businesses</h1><p>Bweretsa Express is the regular supplier and delivery partner of these businesses around Bunda.</p>
  ${list.length ? h`<div class="grid g2">${list.map((p) => h`<div class="card row">${p.logo_url ? h`<img src="${p.logo_url}" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:10px">` : ''}<div style="flex:1;min-width:200px"><h3>${p.business_name}</h3><p>${p.description || ''}</p></div></div>`)}</div>` : h`<div class="card"><p>Partner businesses will be shown here soon.</p></div>`}
  <div class="card" style="margin-top:18px"><h3>Does your business need a regular supplier?</h3><p>We can buy your regular supplies from Mitundu Market and Town every week. Create an account and send us a message in the app.</p><a class="btn" href="#/help">Contact us</a></div>`);
}

export async function about(ctx) {
  ctx.render(h`<h1>About Bweretsa Express</h1><div class="grid g2"><div class="card"><p>Bweretsa Express was started by <b>Hopeson Chagota</b>, a student of Agribusiness Management at LUANAR, Bunda Campus. It saves people the time and cost of travelling to the market, and it is built on trust.</p>
  <p class="quote"><i>${SLOGAN}</i></p><h3>Our promise</h3><p>We buy what you ask for, we tell you the true prices, and we deliver on time.</p></div>
  <div class="card"><h3>Good to know</h3><ul><li>Markets: Mitundu Market, Lilongwe Town and Waka Waka Market.</li><li>Usual working day: Saturday.</li><li>Fees: half of the transport cost.</li><li>Payments: directly to the business, never in the app.</li><li>Chat: inside the app, so your conversations stay private.</li></ul></div></div>`);
}

export async function help(ctx) {
  const phone = setting('contact_phone'), email = setting('contact_email'), wa = setting('whatsapp_order_number');
  const faq = [
    ['How do I place an order?', 'Browse the products, add what you need to your order, review it, and send it. If WhatsApp sending is switched on, we prepare the message and you press Send.'],
    ['Do I pay in the app?', 'No. The app never takes money. You pay the business directly: cash on delivery, Airtel Money or TNM Mpamba.'],
    ['How much will it cost?', 'You pay the real price of the goods plus a service fee that is half of the transport cost. The business confirms the prices before buying.'],
    ['When will my order arrive?', 'We usually go on Saturdays. The business confirms the delivery time. We do not promise a time before it is confirmed.'],
    ['How do I follow my order?', 'Open Orders in the app. You will see Pending, Bought, In Transit or Delivered, with a short message from the business.'],
    ['I made a mistake in my order. What now?', 'Open the order and tap Chat with us, or cancel it if it is still pending.'],
    ['How do I see, correct or delete my data?', 'Open Profile, then Privacy requests, and tell us what you need.'],
  ];
  ctx.render(h`<h1>Help</h1><div class="grid g2"><div>
    ${faq.map(([q, a]) => h`<details class="card" style="margin-bottom:8px"><summary><b>${q}</b></summary><p>${a}</p></details>`)}</div>
    <div class="card"><h3>Contact us</h3>
    <p><a class="btn block" href="${state.session ? '#/account/messages' : '#/login?next=%2Faccount%2Fmessages'}">Chat with us in the app</a></p>
    ${phone ? h`<p>Business phone: <a href="tel:${phone}">${phone}</a></p>` : ''}${email ? h`<p>Email: <a href="mailto:${email}">${email}</a></p>` : ''}
    ${wa ? h`<p class="small muted">Orders sent on WhatsApp go to ${wa}.</p>` : ''}
    <p class="small"><a href="#/terms">Terms of use</a> &middot; <a href="#/privacy">Privacy notice</a></p></div></div>`);
}

const REVIEW_NOTE = 'This is a starting text. Please have it checked and update it before you launch.';
export async function terms(ctx) {
  ctx.render(h`<h1>Terms of use</h1><div class="card"><ul>
  <li><b>What we do:</b> we buy items for you at the market and deliver them. Prices, availability and delivery times are confirmed by the business and are not promised before that.</li>
  <li><b>Orders:</b> an order is only accepted when the business confirms it. You can cancel an order while it is still pending.</li>
  <li><b>Payment:</b> there is no online payment. You pay the business directly, outside the app, in cash or by mobile money.</li>
  <li><b>Your account:</b> keep your password private. Give correct details so we can reach you.</li>
  <li><b>Respect:</b> be polite in chat. Abusive accounts may be disabled.</li></ul><p class="small muted">${REVIEW_NOTE}</p></div>`);
}
export async function privacy(ctx) {
  ctx.render(h`<h1>Privacy notice</h1><div class="card"><ul>
  <li><b>What we keep:</b> your name, email, phone number, delivery place, orders and chat messages. We keep only what is needed to run your orders.</li>
  <li><b>Who sees it:</b> only you and the business staff. Phone numbers and addresses are never shown on the website.</li>
  <li><b>Ratings and photos:</b> a rating or comment is shown publicly only if you agree, with your first name only. Customer photos are shown only with consent and can be removed at any time.</li>
  <li><b>Payments:</b> the app never takes money and never asks for a PIN, card number or mobile money password.</li>
  <li><b>Your rights:</b> you can ask to see, correct or delete your data. Use Profile, then Privacy requests.</li></ul><p class="small muted">${REVIEW_NOTE}</p></div>`);
}

// ---------- login, register, forgot, reset ----------
export const friendly = (e) => {
  const m = errMsg(e);
  if (/invalid login/i.test(m)) return 'The email or password is not correct.';
  if (/not confirmed/i.test(m)) return 'Please open the verification link we sent to your email first.';
  if (/already registered|already been registered/i.test(m)) return 'This email already has an account. Please sign in instead.';
  if (/password/i.test(m) && /least/i.test(m)) return 'Your password must have at least 8 characters.';
  return m;
};
const safeNext = (n) => (n && n.startsWith('/') && !n.startsWith('/admin') ? n : '/');
export async function login(ctx) {
  const next = safeNext(ctx.query.next);
  ctx.render(h`<div class="narrow"><h1>Sign in</h1><form class="card" id="f">
    <label for="em">Email</label><input id="em" type="email" autocomplete="email" required>
    <label for="pw">Password</label><input id="pw" type="password" autocomplete="current-password" required>
    <p class="err" id="msg" role="alert"></p>
    <button class="btn block" type="submit">Sign in</button>
    <p class="small"><a href="#/forgot">Forgot your password?</a></p></form>
    <p class="center">New here? <a href="#/agree">Create an account</a></p>
    <p class="center small muted">Staff? <a href="#/admin/login">Staff sign in</a></p></div>`);
  $('#f', ctx.view).addEventListener('submit', async (e) => {
    e.preventDefault();
    await guard($('button', e.target), async () => {
      const { error } = await sb.auth.signInWithPassword({ email: $('#em').value.trim(), password: $('#pw').value });
      if (error) { $('#msg').textContent = friendly(error); return; }
      go(next);
    });
  });
}
export async function register(ctx) {
  if (!sessionStorage.getItem('bx_agreed')) { go('/agree'); return; }
  ctx.render(h`<div class="narrow"><h1>Create your account</h1><form class="card" id="f">
    <label for="nm">Full name</label><input id="nm" required autocomplete="name">
    <label for="ph">Phone number (we call you about deliveries; it is not used to sign in)</label><input id="ph" type="tel" required autocomplete="tel" placeholder="e.g. 0999 123 456" pattern="[0-9+ ]{9,16}">
    <label for="em">Email (you will sign in with this)</label><input id="em" type="email" required autocomplete="email">
    <label for="pw">Password (at least 8 characters)</label><input id="pw" type="password" minlength="8" required autocomplete="new-password">
    <label for="pw2">Confirm password</label><input id="pw2" type="password" minlength="8" required autocomplete="new-password">
    <label for="dp">Delivery area (optional)</label><input id="dp" placeholder="e.g. LUANAR hostel, Bunda trading centre">
    <label for="ty">I am ordering as</label><select id="ty"><option value="individual">An individual</option><option value="business">A business</option></select>
    <div id="bz" hidden><label for="bn">Business name</label><input id="bn"></div>
    <p class="err" id="msg" role="alert"></p>
    <button class="btn block" type="submit">Create account</button></form>
    <p class="center">Already have an account? <a href="#/login">Sign in</a></p></div>`);
  $('#ty').addEventListener('change', (e) => { $('#bz').hidden = e.target.value !== 'business'; });
  $('#f', ctx.view).addEventListener('submit', async (e) => {
    e.preventDefault();
    if ($('#pw').value !== $('#pw2').value) { $('#msg').textContent = 'The two passwords are not the same.'; return; }
    await guard($('button', e.target), async () => {
      const { data, error } = await sb.auth.signUp({
        email: $('#em').value.trim(), password: $('#pw').value,
        options: { data: { name: $('#nm').value.trim(), phone: $('#ph').value.trim(), type: $('#ty').value, business_name: $('#bn').value.trim(), delivery_place: $('#dp').value.trim() }, emailRedirectTo: location.origin + location.pathname },
      });
      if (error) { $('#msg').textContent = friendly(error); return; }
      if (data.session) { go('/'); return; }
      ctx.render(h`<div class="card narrow center"><h2>Check your email</h2><p>We sent a verification link to <b>${$('#em').value}</b>. Open it, then come back and sign in.</p><a class="btn" href="#/login">Go to sign in</a></div>`);
    });
  });
}
export async function forgot(ctx) {
  ctx.render(h`<div class="narrow"><h1>Forgot your password?</h1><form class="card" id="f"><p>Type your email and we will send you a link to choose a new password.</p>
    <label for="em">Email</label><input id="em" type="email" required><p class="err" id="msg"></p><button class="btn" type="submit">Send the link</button></form></div>`);
  $('#f', ctx.view).addEventListener('submit', async (e) => {
    e.preventDefault();
    await guard($('button', e.target), async () => {
      const { error } = await sb.auth.resetPasswordForEmail($('#em').value.trim(), { redirectTo: location.origin + location.pathname });
      if (error) { $('#msg').textContent = friendly(error); return; }
      // the same message is shown whether or not the email has an account
      ctx.render(h`<div class="card narrow center"><h2>Check your email</h2><p>If this email has an account, a reset link is on its way.</p></div>`);
    });
  });
}
export async function reset(ctx) {
  if (!state.session) { ctx.render(h`<div class="card narrow center"><p>This link has expired. Please ask for a new one.</p><a class="btn" href="#/forgot">Forgot password</a></div>`); return; }
  ctx.render(h`<div class="narrow"><h1>Choose a new password</h1><form class="card" id="f">
    <label for="pw">New password (at least 8 characters)</label><input id="pw" type="password" minlength="8" required autocomplete="new-password"><p class="err" id="msg"></p><button class="btn" type="submit">Save password</button></form></div>`);
  $('#f', ctx.view).addEventListener('submit', async (e) => {
    e.preventDefault();
    await guard($('button', e.target), async () => {
      const { error } = await sb.auth.updateUser({ password: $('#pw').value });
      if (error) { $('#msg').textContent = friendly(error); return; }
      toast('Your password has been changed.', 'success'); go('/');
    });
  });
}
