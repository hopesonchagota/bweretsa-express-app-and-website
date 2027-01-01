// Public pages: welcome, how it works, help, legal, login and registration.
import { sb, state, h, raw, esc, $, $$, on, go, num, fmtDate, toast, guard, errMsg, cart, waLink, STATUS_LABEL } from '../lib.js';
import { setting, introVideo, parseVideoLink } from '../data.js';
import { waNumber } from '../pricing.js';
import { stars, productCard, bindProductActions, statusText } from './shared.js';
import { SITE_NAME, TAGLINE, SLOGAN } from '../config.js';
import { adVideoBlock, stickmanBlock, bindStickmanPlayers } from '../stickman.js';
import { mergeCatalogue } from '../catalog.js';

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

// ---------- pricing note (no costs, prices, or fees shown on customer screens) ----------
export function calculator() {
  return h`<div class="card summary" id="calc" style="border:2px solid var(--orange)">
    <span class="pill" style="background:var(--orange);color:var(--navy);margin-bottom:8px">Discussed in Chat</span>
    <h3 style="margin-bottom:6px">No prices or fees listed in the app</h3>
    <p style="margin:0 0 8px">Send your order list first — even custom items that are not on display. Once we receive it, we chat with you directly inside the app to confirm availability, delivery time, and pricing.</p>
    <p class="small muted" style="margin:0"><b>No online payment.</b> You pay the business directly, outside the app, after everything is agreed.</p></div>`;
}
export function bindCalculator() {}

function testimonialsSection({ testimonials = [], reviews = [], gallery = [], rating = null } = {}) {
  const hasAny = testimonials.length || reviews.length || gallery.length;
  const shownReviews = testimonials.length >= 3 ? [] : reviews.slice(0, Math.max(0, 3 - testimonials.length));
  return h`<section class="block" id="testimonialsSection">
    <div class="row between">
      <h2>Testimonials &amp; customer photos</h2>
      <a href="#/stories">See all</a>
    </div>
    ${rating && rating.total > 0 ? h`<p class="small" style="margin-top:-6px">${stars(rating.average)} <b>${rating.average}</b> from ${rating.total} rating${rating.total == 1 ? '' : 's'}</p>` : ''}
    ${hasAny ? h`
      <div class="grid g3">
        ${testimonials.map((t) => h`<article class="card testimonial-card">
          ${t.image_url ? h`<img class="testimonial-photo" src="${t.image_url}" alt="${t.display_name}" loading="lazy">` : ''}
          <div class="testimonial-body">
            ${t.rating ? stars(t.rating) : ''}
            ${t.quote ? h`<p>${t.quote}</p>` : ''}
            <b>${t.display_name}</b>
          </div>
        </article>`)}
        ${shownReviews.map((x) => h`<article class="card quote">${stars(x.rating)}<p>${x.comment || ''}</p><b>${x.first_name}</b>${x.created_at ? h` <span class="small muted">${fmtDate(x.created_at)}</span>` : ''}</article>`)}
      </div>
      ${gallery.length ? h`<div class="grid g3" style="margin-top:14px">
        ${gallery.map((g) => h`<figure class="card gallery-card">
          <img class="testimonial-photo" src="${g.image_url}" alt="${g.title || 'Customer photo'}" loading="lazy">
          ${(g.caption || g.title) ? h`<figcaption class="small muted">${g.caption || g.title}</figcaption>` : ''}
        </figure>`)}
      </div>` : ''}
    ` : h`<div class="card">
      <p style="margin-top:0">Stories and photos from happy customers will appear here soon.</p>
      <div class="row">
        <a class="btn ghost sm" href="#/stories">Open testimonials</a>
        ${state.isStaff ? h`<a class="btn sm" href="#/admin/reviews">Add customer photo or testimonial</a>` : ''}
      </div>
    </div>`}
  </section>`;
}

// ---------- home: welcome screen for visitors, dashboard for signed-in customers ----------
export async function home(ctx) {
  if (state.session && state.customer) return dashboard(ctx);
  let prod = { data: [] }, tes = { data: [] }, rev = { data: [] }, gal = { data: [] }, rating = { data: null }, part = { data: [] };
  if (sb && navigator.onLine && !state.offline) {
    try {
      [prod, tes, rev, gal, rating, part] = await Promise.all([
        sb.from('products').select('*').eq('active', true).neq('availability', 'out').order('sort').limit(6),
        sb.from('testimonials').select('*').eq('visible', true).order('created_at', { ascending: false }).limit(3),
        sb.from('public_reviews').select('*').order('created_at', { ascending: false }).limit(3),
        sb.from('gallery').select('*').eq('visible', true).order('created_at', { ascending: false }).limit(3),
        sb.from('public_rating').select('*').maybeSingle(),
        sb.from('partners').select('business_name').eq('show_publicly', true),
      ]);
    } catch { /* offline fallback uses bundled catalogue */ }
  }
  const merged = mergeCatalogue([], prod.error ? [] : (prod.data || []));
  const products = merged.products
    .filter((p) => p.availability !== 'out')
    .sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || (a.sort ?? 99) - (b.sort ?? 99))
    .slice(0, 3);
  const testimonials = tes.data || [], reviews = rev.data || [], gallery = gal.data || [];
  const r = rating.data, partners = part.data || [];
  const v = introVideo();
  ctx.render(h`
  <section class="hero" style="margin:-18px -16px 0;padding-left:16px;padding-right:16px"><div class="hero-grid">
    <div><h1>${TAGLINE}</h1>
      <p>Bweretsa Express buys what you need at Mitundu Market and in Lilongwe Town and brings it to you in Bunda. Browse, prepare your order, and track it in the app.</p>
      <div class="row"><a class="btn" href="#/how">Get started</a><a class="btn ghost" href="#/login">Sign in</a><a class="btn ghost" href="#/shop">Browse products</a></div>
      ${r && r.total > 0 ? h`<p style="margin-top:14px">${stars(r.average)} <b>${r.average}</b> from ${r.total} rating${r.total == 1 ? '' : 's'}</p>` : ''}
    </div><div class="hero-logo-card"><img src="icons/bweretsa-logo-full.jpg" alt="Bweretsa Express"></div></div></section>
  <section class="block"><h2 class="center">How it works</h2><div class="grid g3 steps" style="margin-top:22px">
    <div class="card"><h3>Browse or request</h3><p>Look through our products and tap <b>Add to order</b> — or request any custom item not on display.</p></div>
    <div class="card"><h3>Review &amp; place order</h3><p>Open Cart, adjust quantities, enter your delivery place and date, then tap <b>Place order in the app</b>.</p></div>
    <div class="card"><h3>Chat &amp; track by email</h3><p>We reply in your order chat to confirm and discuss pricing. You also get email updates until it is delivered.</p></div></div></section>
  <section class="block" id="videoSection">
    ${raw(adVideoBlock())}
    <div style="margin-top:14px">${raw(stickmanBlock('tutorial'))}</div>
    ${v ? h`<div style="margin-top:14px">${videoBlock(v)}</div>` : ''}
  </section>
  ${products.length ? h`<section class="block"><div class="row between"><h2>Featured products</h2><a href="#/shop">See all</a></div><div class="grid g3">${products.map(productCard)}</div></section>` : ''}
  ${testimonialsSection({ testimonials, reviews, gallery, rating: r })}
  <section class="block"><div class="grid g2"><div>${calculator()}</div>
    <div class="card"><h3>Simple and direct</h3><p>We keep ordering simple. Pick what you need (or write a custom request), place your order in the app, and chat with us directly to finalize everything before we buy.</p>
    <p><b>No online payment.</b> You pay the business directly, outside the app.</p><p><a href="#/how">See the full step-by-step guide</a></p></div></div></section>
  ${partners.length ? h`<section class="block"><h2>Businesses we serve</h2><p>${partners.map((p) => p.business_name).join(' · ')}</p></section>` : ''}`);
  bindVideo(ctx.view); bindCalculator(ctx.view); bindProductActions(ctx.view, products);
  ctx.onLeave(bindStickmanPlayers(ctx.view));
}

async function dashboard(ctx) {
  const c = state.customer;
  let cats = { data: [] }, prod = { data: [] }, ords = { data: [] }, loy = { data: null }, tes = { data: [] }, rev = { data: [] }, gal = { data: [] }, rating = { data: null };
  if (sb && navigator.onLine && !state.offline) {
    try {
      [cats, prod, ords, loy, tes, rev, gal, rating] = await Promise.all([
        sb.from('categories').select('*').eq('active', true).order('sort'),
        sb.from('products').select('*').eq('active', true).neq('availability', 'out').order('sort').limit(6),
        sb.from('orders').select('*').eq('customer_id', c.id).not('status', 'in', '(delivered,paid,cancelled)').order('created_at', { ascending: false }).limit(3),
        sb.rpc('my_loyalty'),
        sb.from('testimonials').select('*').eq('visible', true).order('created_at', { ascending: false }).limit(3),
        sb.from('public_reviews').select('*').order('created_at', { ascending: false }).limit(3),
        sb.from('gallery').select('*').eq('visible', true).order('created_at', { ascending: false }).limit(3),
        sb.from('public_rating').select('*').maybeSingle(),
      ]);
    } catch { /* offline fallback uses bundled catalogue */ }
  }
  const merged = mergeCatalogue(cats.error ? [] : (cats.data || []), prod.error ? [] : (prod.data || []));
  const categories = merged.categories;
  const products = merged.products
    .filter((p) => p.availability !== 'out')
    .sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || (a.sort ?? 99) - (b.sort ?? 99))
    .slice(0, 3);
  const active = ords.data || [], l = loy.data;
  const first = (c.name || '').split(' ')[0];
  ctx.render(h`<h1>Hello, ${first}</h1>
  <form id="sf" class="row" style="margin-bottom:12px"><input id="q" type="search" placeholder="Search for a product" aria-label="Search products" style="flex:1;min-width:200px"><button class="btn" type="submit">Search</button></form>
  ${categories.length ? h`<div class="chips">${categories.map((x) => h`<a class="chip" href="#/shop/c/${x.id}">${x.name}</a>`)}</div>` : ''}
  <h2>Your active orders</h2>
  ${active.length ? h`<div class="grid g3">${active.map((o) => h`<a class="card" href="#/account/orders/${o.id}" style="text-decoration:none;color:inherit"><b>${o.order_code}</b> <span class="badge st-${o.status}">${STATUS_LABEL[o.status]}</span><p class="small muted">${statusText(o)}</p></a>`)}</div>`
    : h`<div class="card"><p>You have no active orders. <a href="#/shop">Browse products</a> to start one.</p></div>`}
  ${l ? h`<p class="small muted" style="margin-top:10px">Loyalty level: <b>${l.level}</b>${l.orders_to_next ? ` · ${l.orders_to_next} more completed order(s) to reach ${l.next_level}` : ''}</p>` : ''}
  <div class="row between" style="margin-top:18px"><h2>Featured products</h2><a href="#/shop">See all</a></div>
  <div class="grid g3">${products.map(productCard)}</div>
  ${testimonialsSection({ testimonials: tes.data || [], reviews: rev.data || [], gallery: gal.data || [], rating: rating.data })}
  <div class="card" style="margin-top:18px"><h3>Need help?</h3><p>Ask a question or report an order issue.</p><a class="btn ghost" href="#/account/messages">Chat with us</a> <a class="btn ghost" href="#/help">Help and questions</a></div>`);
  $('#sf', ctx.view).addEventListener('submit', (e) => { e.preventDefault(); go('/search?q=' + encodeURIComponent($('#q').value.trim())); });
  bindProductActions(ctx.view, products);
}

export async function how(ctx) {
  const v = introVideo();
  ctx.render(h`<h1>How it works</h1>
  <div style="margin-top:12px">${raw(stickmanBlock('tutorial'))}</div>
  <div class="grid g3 steps" style="margin:22px 0"><div class="card"><h3>1. Browse or search</h3><p>Tap <b>Shop</b> or <b>Search</b> to find what you need, then tap <b>Add to order</b> on every item.</p></div>
  <div class="card"><h3>2. Custom order</h3><p>Need something not listed? Open <b>Cart</b>, tap <b>Request an item that is not in the catalogue</b>, type the item name, quantity, and tap <b>Add to my order</b>.</p></div>
  <div class="card"><h3>3. Place, chat &amp; track</h3><p>Tap <b>Review order</b>, enter your delivery place and date, and tap <b>Place order in the app</b>. We reply in your order chat and send email updates until delivered.</p></div></div>
  <div class="grid g2"><div class="card"><h3>What to expect</h3><ul><li>We do not show prices or fees in the app — everything is discussed directly in your order chat before we buy.</li><li>There is <b>no online payment</b>. You pay the business directly, outside the app.</li><li>You get <b>email updates</b> when your order is received, bought, in transit, or delivered — even when the app is closed.</li></ul></div>
  <div class="card"><h3>Where &amp; when we shop</h3><p>We buy at <b>Mitundu Market</b>, in <b>Lilongwe Town</b>, and at Waka Waka Market on the way to Town. The usual working day is <b>Saturday</b>.</p><p>Follow every step inside <b>My orders</b>: <b>Pending</b> → <b>Bought</b> → <b>In Transit</b> → <b>Delivered</b>.</p></div></div>
  <div style="margin-top:18px">${raw(adVideoBlock())}</div>
  ${v ? h`<div style="margin-top:14px">${videoBlock(v)}</div>` : ''}
  <p class="center" style="margin-top:22px">${state.session ? h`<a class="btn" href="#/shop">Browse products</a>` : h`<a class="btn" href="#/agree">Continue</a> <a class="btn ghost" href="#/login">I already have an account</a>`}</p>`);
  bindVideo(ctx.view);
  ctx.onLeave(bindStickmanPlayers(ctx.view));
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
  ctx.render(h`<h1>Pricing &amp; payment</h1>
  <div class="grid g2">
    <div>${calculator()}</div>
    <div class="card"><h3>How it works</h3>
      <p>We do not list prices, costs, or service fees anywhere in the app. Simply add the items you want (or make a custom order) and send your order.</p>
      <p>We will message you directly in your <b>order chat</b> to confirm availability, delivery time, and agree on everything before buying.</p>
      <p><b>Markets we visit:</b> Mitundu Market, Lilongwe Town, and Waka Waka Market on the way to Town.</p>
    </div>
  </div>
  <h2 style="margin-top:24px">How to pay</h2><div class="card"><p>${setting('payment_instructions')}</p></div>`);
}

export async function stories(ctx) {
  const [rev, rating, tes, gal] = await Promise.all([
    sb.from('public_reviews').select('*').order('created_at', { ascending: false }).limit(40),
    sb.from('public_rating').select('*').maybeSingle(),
    sb.from('testimonials').select('*').eq('visible', true).order('created_at', { ascending: false }),
    sb.from('gallery').select('*').eq('visible', true).order('created_at', { ascending: false }),
  ]);
  const r = rating.data, reviews = rev.data || [], testimonials = tes.data || [], gallery = gal.data || [];
  const hasAny = testimonials.length || reviews.length || gallery.length;
  ctx.render(h`<div class="row between"><h1 style="margin:0">Testimonials &amp; customer photos</h1>${state.isStaff ? h`<a class="btn sm" href="#/admin/reviews">+ Add testimonial or photo</a>` : ''}</div>
  ${r && r.total > 0 ? h`<p style="font-size:1.15rem">${stars(r.average)} <b>${r.average}</b> average from ${r.total} rating${r.total == 1 ? '' : 's'}</p>` : h`<p class="muted">Customer ratings, testimonials, and delivery photos appear here after consent.</p>`}
  ${testimonials.length ? h`<h2 style="margin-top:18px">Testimonials</h2><div class="grid g3">${testimonials.map((t) => h`<article class="card testimonial-card">${t.image_url ? h`<img class="testimonial-photo" src="${t.image_url}" alt="${t.display_name}" loading="lazy">` : ''}<div class="testimonial-body">${t.rating ? stars(t.rating) : ''}<p>${t.quote || ''}</p><b>${t.display_name}</b></div></article>`)}</div>` : ''}
  ${gallery.length ? h`<h2 style="margin-top:22px">Past customer photos</h2><div class="grid g3">${gallery.map((g) => h`<figure class="card gallery-card"><img class="testimonial-photo" src="${g.image_url}" alt="${g.title || 'Customer photo'}" loading="lazy"><figcaption class="small muted">${g.caption || g.title || ''}</figcaption></figure>`)}</div>` : ''}
  ${reviews.length ? h`<h2 style="margin-top:22px">Ratings and comments</h2><div class="grid g3">${reviews.map((x) => h`<article class="card quote">${stars(x.rating)}<p>${x.comment || ''}</p><b>${x.first_name}</b> <span class="small muted">${fmtDate(x.created_at)}</span></article>`)}</div>` : ''}
  ${!hasAny ? h`<div class="card"><p>No customer testimonials or photos have been posted yet.${state.isStaff ? ' Tap the button above to upload your first customer story or delivery photo.' : ' Check back soon or rate your next order from My orders!'}</p></div>` : ''}`);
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
  <p class="quote"><i>${SLOGAN}</i></p><h3>Our promise</h3><p>We buy what you ask for, we communicate clearly in chat, and we deliver on time.</p></div>
  <div class="card"><h3>Good to know</h3><ul><li>Markets: Mitundu Market, Lilongwe Town and Waka Waka Market.</li><li>Usual working day: Saturday.</li><li>Pricing: discussed directly with you in your order chat.</li><li>Payments: directly to the business, never in the app.</li><li>Chat: inside the app, so your conversations stay private.</li></ul></div></div>`);
}

export async function help(ctx) {
  const phone = setting('contact_phone'), email = setting('contact_email'), wa = setting('whatsapp_order_number');
  const faq = [
    ['How do I place an order?', 'Browse the products, tap Add to order, open Cart, tap Review order, fill in your delivery place and date, and tap Place order in the app. We reply in your order chat to confirm everything.'],
    ['How do I order something not on display (custom order)?', 'Open Cart, tap "Request an item that is not in the catalogue", type the item name, quantity, and where to buy (if you know), then tap Add to my order.'],
    ['Do I pay in the app?', 'No. The app never takes money. You pay the business directly: cash on delivery, Airtel Money or TNM Mpamba.'],
    ['Where do I see prices or fees?', 'We do not show prices, costs, or fees inside the app. Once you send your order, we discuss everything directly with you in your order chat.'],
    ['How will I know when my order is updated?', 'We send email updates to your account email whenever your order is received, bought, in transit, or delivered — and when we reply to your chat message — even when the app is closed.'],
    ['When will my order arrive?', 'We usually go on Saturdays. The business confirms the delivery time in your order chat.'],
    ['How do I follow my order?', 'Open Orders in the app. You will see Pending, Bought, In Transit or Delivered, with updates from the business.'],
    ['I made a mistake in my order. What now?', 'Open the order and send a message in chat, or cancel it if it is still pending.'],
    ['How do I see, correct or delete my data?', 'Open Profile, then Privacy requests, and tell us what you need.'],
  ];
  ctx.render(h`<h1>Help</h1><div class="grid g2"><div>
    ${faq.map(([q, a]) => h`<details class="card" style="margin-bottom:8px"><summary><b>${q}</b></summary><p>${a}</p></details>`)}</div>
    <div class="card"><h3>Contact us</h3>
    <p><a class="btn block" href="${state.session ? '#/account/messages' : '#/login?next=%2Faccount%2Fmessages'}">Chat with us in the app</a></p>
    <p><a class="btn green block" target="_blank" rel="noopener" href="${waLink(wa || '0988609202', 'Hello Bweretsa Express, I have a question.')}">Ask a question on WhatsApp</a></p>
    <p class="small muted">Orders are placed and negotiated inside the app. Use WhatsApp above if you need help or have a question.</p>
    ${phone ? h`<p>Business phone: <a href="tel:${phone}">${phone}</a></p>` : ''}${email ? h`<p>Email: <a href="mailto:${email}">${email}</a></p>` : ''}
    <p class="small"><a href="#/terms">Terms of use</a> &middot; <a href="#/privacy">Privacy notice</a></p></div></div>
    <div style="margin-top:18px">${raw(stickmanBlock('tutorial'))}</div>`);
  ctx.onLeave(bindStickmanPlayers(ctx.view));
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
const emailRedirectUrl = () => location.origin + location.pathname;
export const friendly = (e) => {
  const m = errMsg(e);
  if (/invalid login/i.test(m)) return 'The email or password is not correct.';
  if (/not confirmed|confirm your email/i.test(m)) return 'Please open the verification link we sent to your email first.';
  if (/already registered|already been registered/i.test(m)) return 'This email already has an account. Please sign in instead.';
  if (/rate limit|too many/i.test(m)) return 'Too many emails were sent recently. Please wait a few minutes and try again (or check your Spam folder).';
  if (/password/i.test(m) && /least/i.test(m)) return 'Your password must have at least 8 characters.';
  if (/email address.*invalid|unable to validate email/i.test(m)) return 'Please enter a valid email address.';
  if (/failed to fetch|networkerror|load failed/i.test(m)) return 'Could not reach the server. Check your mobile data/Wi-Fi (or turn off VPN/ad blocker) and try again.';
  return m;
};
function bindResendButton(root, email, btnId = 'resendBtn', msgId = 'resendMsg') {
  const btn = $('#' + btnId, root);
  if (!btn) return;
  btn.addEventListener('click', async () => {
    const targetEmail = typeof email === 'function' ? email() : email;
    if (!targetEmail) { toast('Please type your email address first.', 'error'); return; }
    await guard(btn, async () => {
      const { error } = await sb.auth.resend({
        type: 'signup',
        email: targetEmail,
        options: { emailRedirectTo: emailRedirectUrl() },
      });
      const msgEl = $('#' + msgId, root);
      if (error) {
        const text = friendly(error);
        if (msgEl) { msgEl.className = 'err small'; msgEl.textContent = text; }
        else toast(text, 'error');
        return;
      }
      const ok = `Verification email sent again to ${targetEmail}. Check your Inbox and Spam/Junk folder.`;
      if (msgEl) { msgEl.className = 'ok small'; msgEl.textContent = ok; }
      toast('Verification email sent!', 'success');
      let wait = 60;
      btn.disabled = true;
      const timer = setInterval(() => {
        wait--;
        if (!document.body.contains(btn) || wait <= 0) {
          clearInterval(timer);
          btn.disabled = false;
          btn.textContent = 'Resend verification email';
          return;
        }
        btn.textContent = `Resend again in ${wait}s`;
      }, 1000);
    });
  });
}
const safeNext = (n) => (n && n.startsWith('/') && !n.startsWith('/admin') ? n : '/');
export async function login(ctx) {
  const next = safeNext(ctx.query.next);
  ctx.render(h`<div class="narrow"><h1>Sign in</h1><form class="card" id="f">
    <label for="em">Email</label><input id="em" type="email" autocomplete="email" required>
    <label for="pw">Password</label><input id="pw" type="password" autocomplete="current-password" required>
    <p class="err" id="msg" role="alert"></p>
    <div id="resendWrap" hidden class="verify-box">
      <p class="small" style="margin:0 0 8px">Haven't received the verification email? Check your Spam/Junk folder or tap below to send a new link.</p>
      <button class="btn sm ghost" type="button" id="resendBtn">Resend verification email</button>
      <p class="small" id="resendMsg" style="margin:6px 0 0"></p>
    </div>
    <button class="btn block" type="submit">Sign in</button>
    <p class="small"><a href="#/forgot">Forgot your password?</a></p></form>
    <p class="center">New here? <a href="#/agree">Create an account</a></p>
    <p class="center small muted">Staff? <a href="#/admin/login">Staff sign in</a></p></div>`);
  bindResendButton(ctx.view, () => $('#em', ctx.view).value.trim());
  $('#f', ctx.view).addEventListener('submit', async (e) => {
    e.preventDefault();
    $('#resendWrap').hidden = true;
    await guard($('button[type=submit]', e.target), async () => {
      const { error } = await sb.auth.signInWithPassword({ email: $('#em').value.trim(), password: $('#pw').value });
      if (error) {
        $('#msg').textContent = friendly(error);
        if (/not confirmed|confirm your email/i.test(errMsg(error))) $('#resendWrap').hidden = false;
        return;
      }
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
    const email = $('#em').value.trim();
    await guard($('button[type=submit]', e.target), async () => {
      const { data, error } = await sb.auth.signUp({
        email, password: $('#pw').value,
        options: {
          data: { name: $('#nm').value.trim(), phone: $('#ph').value.trim(), type: $('#ty').value, business_name: $('#bn').value.trim(), delivery_place: $('#dp').value.trim() },
          emailRedirectTo: emailRedirectUrl(),
        },
      });
      if (error) { $('#msg').textContent = friendly(error); return; }
      if (data.session) { toast('Account created and signed in.', 'success'); go('/'); return; }
      const alreadyExists = data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0;
      ctx.render(h`<div class="card narrow center">
        <h2>${alreadyExists ? 'Email already registered' : 'Check your email'}</h2>
        <p>${alreadyExists
          ? h`<b>${email}</b> already has an account. If you haven't verified it yet, tap resend below. Otherwise sign in.`
          : h`We sent a verification link to <b>${email}</b>. Open the link in your email to confirm your account, then come back and sign in.`}</p>
        <div class="verify-box">
          <p class="small" style="margin:0 0 8px"><b>Didn't see the email?</b></p>
          <ul class="small" style="margin:0 0 10px;padding-left:18px">
            <li>Check your <b>Spam</b>, <b>Junk</b>, or <b>Promotions</b> folder.</li>
            <li>Make sure <b>${email}</b> is spelled correctly.</li>
            <li>Tap the button below to send the verification link again.</li>
          </ul>
          <button class="btn sm ghost" type="button" id="resendBtn">Resend verification email</button>
          <p class="small" id="resendMsg" style="margin:6px 0 0"></p>
        </div>
        <div class="row center" style="justify-content:center;margin-top:12px">
          <a class="btn" href="#/login">Go to sign in</a>
        </div></div>`);
      bindResendButton(ctx.view, email);
    });
  });
}
export async function forgot(ctx) {
  const preEmail = ctx.query.email || '';
  const showSentStep = (email) => {
    ctx.render(h`<div class="narrow"><h1>Check your email</h1>
      <div class="card">
        <p>If <b>${email}</b> has an account, we sent a <b>Reset Password</b> email to it.</p>
        <div class="verify-box" style="margin-bottom:14px">
          <p class="small" style="margin:0 0 6px"><b>Next steps:</b></p>
          <ol class="small" style="margin:0;padding-left:18px">
            <li>Open your email (check <b>Inbox</b>, <b>Spam/Junk</b>, and <b>Promotions</b>).</li>
            <li>Tap the <b>Reset Password</b> link inside — it will bring you right back to this app to choose your new password.</li>
          </ol>
        </div>
        <div class="row between" style="margin-top:12px">
          <button class="btn sm ghost" type="button" id="resendResetBtn">Resend reset email</button>
          <a class="small" href="#/login">Back to sign in</a>
        </div>
        <p class="small" id="resendResetMsg" style="margin:6px 0 0"></p>
        <details style="margin-top:14px">
          <summary class="small muted" style="cursor:pointer">Received a 6-digit code instead of a link?</summary>
          <form id="vf" style="margin-top:10px">
            <label for="em2">Email</label><input id="em2" type="email" required value="${email}" autocomplete="email">
            <label for="tok">6-digit reset code</label><input id="tok" type="text" inputmode="numeric" pattern="[0-9]{6,8}" maxlength="8" placeholder="e.g. 123456" autocomplete="one-time-code" required>
            <p class="err" id="vmsg" role="alert"></p>
            <button class="btn block" type="submit">Verify code &amp; reset password</button>
          </form>
        </details>
      </div></div>`);

    $('#vf', ctx.view)?.addEventListener('submit', async (e) => {
      e.preventDefault();
      $('#vmsg').textContent = '';
      await guard($('button[type=submit]', e.target), async () => {
        const em = $('#em2').value.trim();
        const token = $('#tok').value.trim();
        const { error } = await sb.auth.verifyOtp({ email: em, token, type: 'recovery' });
        if (error) {
          $('#vmsg').textContent = /expired|invalid/i.test(errMsg(error))
            ? 'That reset code is invalid or expired. Please check the digits or tap Resend reset email.'
            : friendly(error);
          return;
        }
        try { sessionStorage.removeItem('bx_pending_reset'); } catch { /* ignore */ }
        toast('Code verified! Choose your new password.', 'success');
        go('/reset');
      });
    });

    const rb = $('#resendResetBtn', ctx.view);
    rb.addEventListener('click', async () => {
      const target = ($('#em2', ctx.view)?.value || '').trim() || email;
      await guard(rb, async () => {
        try { sessionStorage.setItem('bx_pending_reset', '1'); } catch { /* ignore */ }
        const { error } = await sb.auth.resetPasswordForEmail(target, {
          redirectTo: emailRedirectUrl(),
        });
        const msgEl = $('#resendResetMsg', ctx.view);
        if (error) { msgEl.className = 'err small'; msgEl.textContent = friendly(error); return; }
        msgEl.className = 'ok small';
        msgEl.textContent = `Reset link sent again to ${target}. Check Inbox and Spam/Junk.`;
        let wait = 60;
        rb.disabled = true;
        const timer = setInterval(() => {
          wait--;
          if (!document.body.contains(rb) || wait <= 0) {
            clearInterval(timer);
            rb.disabled = false;
            rb.textContent = 'Resend reset email';
            return;
          }
          rb.textContent = `Resend again in ${wait}s`;
        }, 1000);
      });
    });
  };

  ctx.render(h`<div class="narrow"><h1>Forgot your password?</h1><form class="card" id="f">
    <p>Enter your account email (admin, staff, or customer) and we will send you a <b>Reset Password</b> link that brings you straight back to the app.</p>
    <label for="em">Email</label><input id="em" type="email" required value="${preEmail}" autocomplete="email">
    <p class="err" id="msg" role="alert"></p>
    <button class="btn block" type="submit">Send reset password link</button>
    <p class="small center" style="margin-top:12px"><a href="#/login">Back to sign in</a></p></form></div>`);
  $('#f', ctx.view).addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#em').value.trim();
    await guard($('button[type=submit]', e.target), async () => {
      try { sessionStorage.setItem('bx_pending_reset', '1'); } catch { /* ignore */ }
      const { error } = await sb.auth.resetPasswordForEmail(email, {
        redirectTo: emailRedirectUrl(),
      });
      if (error) { $('#msg').textContent = friendly(error); return; }
      // the same message is shown whether or not the email has an account
      showSentStep(email);
    });
  });
}
export async function reset(ctx) {
  if (!state.session) {
    ctx.render(h`<div class="card narrow center">
      <h2>Link or code expired</h2>
      <p>Please request a new password reset code to continue.</p>
      <a class="btn" href="#/forgot">Request reset code</a></div>`);
    return;
  }
  ctx.render(h`<div class="narrow"><h1>Choose a new password</h1><form class="card" id="f">
    <label for="pw">New password (at least 8 characters)</label><input id="pw" type="password" minlength="8" required autocomplete="new-password">
    <label for="pw2">Confirm new password</label><input id="pw2" type="password" minlength="8" required autocomplete="new-password">
    <p class="err" id="msg" role="alert"></p>
    <button class="btn block" type="submit">Save new password</button></form></div>`);
  $('#f', ctx.view).addEventListener('submit', async (e) => {
    e.preventDefault();
    if ($('#pw').value !== $('#pw2').value) { $('#msg').textContent = 'The two passwords are not the same.'; return; }
    await guard($('button[type=submit]', e.target), async () => {
      const { error } = await sb.auth.updateUser({ password: $('#pw').value });
      if (error) { $('#msg').textContent = friendly(error); return; }
      toast('Your password has been changed.', 'success');
      go(state.isStaff ? '/admin' : '/');
    });
  });
}
