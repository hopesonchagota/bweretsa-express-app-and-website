import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './bweretsa-express/js/config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STATIC_DIR = path.join(__dirname, 'bweretsa-express');
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const OWNER_EMAIL = (process.env.OWNER_EMAIL || 'hopesonchagota@gmail.com').trim();
const EMAIL_FROM = (process.env.EMAIL_FROM || 'Bweretsa Express <onboarding@resend.dev>').trim();
const BREVO_SENDER_NAME = (process.env.BREVO_SENDER_NAME || 'Bweretsa Express').trim();
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

function shortSnippet(s, max = 48) {
  const clean = String(s ?? '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, max - 1).trimEnd() + '…';
}

// Simple per-IP in-memory rate limit to prevent email spam.
const hits = new Map();
function allowRequest(ip, max = 30) {
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;
  const recent = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  if (recent.length >= max) return false;
  recent.push(now);
  hits.set(ip, recent);
  return true;
}

// Short 5-second dedupe guard keyed on direction + conversation + message snippet
// so accidental double-taps are blocked while every new reply sends immediately.
const chatDedupe = new Map();
function allowChatEmail(key) {
  const now = Date.now();
  const prev = chatDedupe.get(key) || 0;
  if (now - prev < 5 * 1000) return false;
  chatDedupe.set(key, now);
  if (chatDedupe.size > 500) {
    for (const [k, t] of chatDedupe) {
      if (now - t > 60 * 1000) chatDedupe.delete(k);
    }
  }
  return true;
}

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

// Allow the standalone Capacitor Android app (and same-origin web app) to reach /api/* email endpoints.
const ALLOWED_API_ORIGINS = new Set([
  'https://bweretsa-express-api.onrender.com',
  'https://bweretsa-express.onrender.com',
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
  'ionic://localhost',
]);
app.use('/api', (req, res, next) => {
  const origin = req.headers.origin;
  if (origin && (ALLOWED_API_ORIGINS.has(origin) || /^http:\/\/localhost:\d+$/.test(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// Keep only the last few outbound email statuses in memory (no secrets or customer PII).
let lastEmail = null;
const recentEmails = [];
const recordEmail = (kind, ok, status, message, provider = 'none') => {
  const entry = {
    at: new Date().toISOString(),
    kind,
    ok,
    status,
    provider,
    message: String(message || '').slice(0, 240),
  };
  lastEmail = entry;
  recentEmails.unshift(entry);
  if (recentEmails.length > 5) recentEmails.length = 5;
};

function activeProvider() {
  if ((process.env.BREVO_API_KEY || '').trim()) return 'brevo';
  if ((process.env.RESEND_API_KEY || '').trim()) return 'resend';
  return null;
}

async function sendEmail({ to, subject, html, text = '', replyTo = null, kind = 'email' }) {
  const target = String(to || '').trim();
  if (!EMAIL_RE.test(target)) {
    return { ok: false, configured: Boolean(activeProvider()), status: 400, message: 'Invalid recipient email' };
  }

  // Unique X-Entity-Ref-ID stops Gmail from grouping separate alerts into one muted thread.
  const refId = `bx-${randomUUID()}`;
  const cleanReplyTo =
    replyTo && EMAIL_RE.test(replyTo) && replyTo.toLowerCase() !== target.toLowerCase()
      ? replyTo.trim()
      : null;

  const brevoKey = (process.env.BREVO_API_KEY || '').trim();
  if (brevoKey) {
    const senderEmail = (process.env.BREVO_SENDER_EMAIL || OWNER_EMAIL).trim();
    const payload = {
      sender: { name: BREVO_SENDER_NAME, email: senderEmail },
      to: [{ email: target }],
      subject,
      htmlContent: html,
      headers: {
        'X-Entity-Ref-ID': refId,
      },
    };
    if (text) payload.textContent = text;
    if (cleanReplyTo) payload.replyTo = { email: cleanReplyTo };
    const mailRes = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': brevoKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const bodyText = await mailRes.text();
    if (!mailRes.ok) {
      let msg = bodyText;
      try {
        const parsed = JSON.parse(bodyText);
        msg = parsed.message || parsed.error || bodyText;
      } catch { /* keep text */ }
      recordEmail(kind, false, mailRes.status, msg, 'brevo');
      console.error(`[email:${kind}] Brevo error:`, mailRes.status, msg);
      return { ok: false, configured: true, provider: 'brevo', status: mailRes.status, message: msg };
    }
    recordEmail(kind, true, mailRes.status, 'Accepted by Brevo', 'brevo');
    return { ok: true, configured: true, provider: 'brevo', status: mailRes.status, message: 'Accepted by Brevo' };
  }

  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    const payload = {
      from: EMAIL_FROM,
      to: [target],
      subject,
      html,
      headers: {
        'X-Entity-Ref-ID': refId,
      },
    };
    if (text) payload.text = text;
    if (cleanReplyTo) payload.reply_to = cleanReplyTo;
    const mailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const bodyText = await mailRes.text();
    if (!mailRes.ok) {
      let msg = bodyText;
      try {
        const parsed = JSON.parse(bodyText);
        msg = parsed.message || parsed.error?.message || parsed.name || bodyText;
      } catch { /* keep text */ }
      recordEmail(kind, false, mailRes.status, msg, 'resend');
      console.error(`[email:${kind}] Resend error:`, mailRes.status, msg);
      return { ok: false, configured: true, provider: 'resend', status: mailRes.status, message: msg };
    }
    recordEmail(kind, true, mailRes.status, 'Accepted by Resend', 'resend');
    return { ok: true, configured: true, provider: 'resend', status: mailRes.status, message: 'Accepted by Resend' };
  }

  recordEmail(kind, false, 0, 'Neither BREVO_API_KEY nor RESEND_API_KEY is set', 'none');
  return { ok: false, configured: false, provider: null, status: 0, message: 'No email API key is set' };
}

function getBaseUrl(req) {
  const configured = (process.env.APP_URL || '').trim();
  if (configured) return configured.replace(/\/+$/, '');
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
  return `${proto}://${req.get('host')}`.replace(/\/+$/, '');
}

function wrapEmail(title, bodyHtml, ctaLabel, ctaHref, preheader = '') {
  const pre = preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(preheader)}</div>`
    : '';
  return `
    ${pre}
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#14213d;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden">
      <div style="background:#0B2545;color:#ffffff;padding:16px 20px">
        <b style="font-size:17px">Bweretsa Express</b>
      </div>
      <div style="padding:20px">
        <h2 style="color:#0B2545;margin:0 0 10px;font-size:19px">${esc(title)}</h2>
        ${bodyHtml}
        ${ctaHref ? `<p style="margin:22px 0 8px"><a href="${esc(ctaHref)}" style="display:inline-block;background:#FF7A00;color:#0B2545;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:700">${esc(ctaLabel)}</a></p>` : ''}
        <p style="font-size:12px;color:#5b6577;margin:18px 0 0">Tap the button above to jump straight back into your order or chat inside Bweretsa Express.</p>
      </div>
    </div>`;
}

async function authContext(req) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return { error: 'Sign in required', status: 401 };
  const sbHeaders = { apikey: SUPABASE_ANON_KEY, Authorization: auth };
  const uRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: sbHeaders });
  if (!uRes.ok) return { error: 'Invalid session', status: 401 };
  const user = await uRes.json();
  const cRes = await fetch(
    `${SUPABASE_URL}/rest/v1/customers?user_id=eq.${encodeURIComponent(user.id)}&select=id,name,email,role,account_status`,
    { headers: sbHeaders }
  );
  const rows = cRes.ok ? await cRes.json() : [];
  const me = rows[0] || null;
  if (!me || me.account_status !== 'active') return { error: 'Account inactive', status: 403 };
  return { user, me, sbHeaders, isStaff: me.role !== 'customer' };
}

// Report whether outbound email alerts are configured (exposes no secrets or PII).
app.get('/api/email-status', (req, res) => {
  const provider = activeProvider();
  res.json({
    configured: Boolean(provider),
    provider,
    last: lastEmail,
    recent: recentEmails,
  });
});

// Staff-only test email endpoint.
app.post('/api/test-email', async (req, res) => {
  try {
    const ctx = await authContext(req);
    if (ctx.error) return res.status(ctx.status).json({ sent: false, error: ctx.error });
    if (!ctx.isStaff) return res.status(403).json({ sent: false, error: 'Staff access required' });

    const requestedTo = String(req.body?.to || '').trim();
    const to = EMAIL_RE.test(requestedTo) ? requestedTo : OWNER_EMAIL;
    const result = await sendEmail({
      kind: 'test',
      to,
      subject: `🔔 Bweretsa Express test alert (${new Date().toISOString().slice(11, 19)} UTC)`,
      text: `Email alerts are connected via ${activeProvider() || 'none'}. Open Admin Dashboard: ${getBaseUrl(req)}/#/admin`,
      html: wrapEmail(
        'Email alerts are working!',
        `<p>Your Bweretsa Express email notifications are connected via <b>${esc(activeProvider() || 'none')}</b>.</p>
         <p>Orders, status updates (Confirmed, Bought, In Transit, Delivered), and chat replies will now be delivered by email even when the app is closed.</p>`,
        'Open Admin Dashboard',
        `${getBaseUrl(req)}/#/admin`,
        'Test alert from Bweretsa Express'
      ),
    });
    if (!result.ok) {
      return res.status(result.configured ? 502 : 400).json({
        sent: false,
        configured: result.configured,
        provider: result.provider,
        status: result.status,
        error: result.message,
      });
    }
    return res.json({ sent: true, configured: true, provider: result.provider, to });
  } catch (err) {
    console.error('[test-email] Failed:', err);
    return res.status(500).json({ sent: false, error: 'Server error' });
  }
});

// 1) New order placed -> email owner AND email customer confirmation (NO prices/fees shown to customer).
app.post('/api/notify-order', async (req, res) => {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  if (!allowRequest(ip)) return res.status(429).json({ sent: false, error: 'Too many requests' });

  const orderId = String(req.body?.orderId || '');
  if (!UUID_RE.test(orderId)) return res.status(400).json({ sent: false, error: 'Invalid order id' });

  try {
    const ctx = await authContext(req);
    if (ctx.error) return res.status(ctx.status).json({ sent: false, error: ctx.error });

    const [orderRes, itemsRes] = await Promise.all([
      fetch(`${SUPABASE_URL}/rest/v1/orders?id=eq.${orderId}&select=*`, { headers: ctx.sbHeaders }),
      fetch(`${SUPABASE_URL}/rest/v1/order_items?order_id=eq.${orderId}&select=item_name,quantity,unit,market,note&order=created_at`, { headers: ctx.sbHeaders }),
    ]);
    if (!orderRes.ok) return res.status(403).json({ sent: false, error: 'Order could not be verified' });
    const orders = await orderRes.json();
    const order = orders[0];
    if (!order) return res.status(404).json({ sent: false, error: 'Order not found' });
    if (!ctx.isStaff && order.customer_id !== ctx.me.id) {
      return res.status(403).json({ sent: false, error: 'Forbidden' });
    }
    const items = itemsRes.ok ? await itemsRes.json() : [];

    let customer = {};
    const custRes = await fetch(`${SUPABASE_URL}/rest/v1/customers?id=eq.${order.customer_id}&select=name,phone,email`, { headers: ctx.sbHeaders });
    if (custRes.ok) customer = (await custRes.json())[0] || {};

    const baseUrl = getBaseUrl(req);
    const itemsHtml = items
      .map((i) => `<li><b>${esc(i.item_name)}</b> — ${esc(i.quantity)} ${esc(i.unit)}${i.note ? ` <i>(${esc(i.note)})</i>` : ''}</li>`)
      .join('');

    const ownerBody = `
      <p style="margin-top:0;color:#5b6577">Placed inside the Bweretsa Express app.</p>
      <table style="width:100%;border-collapse:collapse;margin:12px 0;font-size:14px">
        <tr><td style="padding:5px 0;color:#5b6577">Customer</td><td style="padding:5px 0"><b>${esc(customer.name || 'Customer')}</b></td></tr>
        <tr><td style="padding:5px 0;color:#5b6577">Phone</td><td style="padding:5px 0">${esc(customer.phone || '-')}</td></tr>
        <tr><td style="padding:5px 0;color:#5b6577">Email</td><td style="padding:5px 0">${esc(customer.email || '-')}</td></tr>
        <tr><td style="padding:5px 0;color:#5b6577">Delivery place</td><td style="padding:5px 0">${esc(order.delivery_place)}</td></tr>
        <tr><td style="padding:5px 0;color:#5b6577">Preferred date</td><td style="padding:5px 0">${esc(order.delivery_date)}${order.urgent ? ' <b>(URGENT)</b>' : ''}</td></tr>
        <tr><td style="padding:5px 0;color:#5b6577">Payment plan</td><td style="padding:5px 0">${esc(order.payment_method)}</td></tr>
      </table>
      <h3 style="color:#0B2545;margin:10px 0 6px">Items</h3>
      <ul style="margin-top:0">${itemsHtml || '<li>See items in the app</li>'}</ul>
      ${order.notes ? `<p><b>Customer note:</b> ${esc(order.notes)}</p>` : ''}`;

    const ownerLink = `${baseUrl}/#/admin/orders/${order.id}`;
    const ownerPreview = `${customer.name || 'A customer'} placed order ${order.order_code} (${items.length} item${items.length === 1 ? '' : 's'}) for ${order.delivery_place}.`;
    const ownerResult = await sendEmail({
      kind: 'order_owner',
      to: OWNER_EMAIL,
      replyTo: customer.email || null,
      subject: `🆕 New order ${order.order_code} from ${customer.name || 'a customer'}`,
      text: `${ownerPreview}\nOpen order: ${ownerLink}`,
      html: wrapEmail(`New Order: ${order.order_code}`, ownerBody, 'Open & Confirm Order', ownerLink, ownerPreview),
    });

    // Also email the customer a clean receipt (ZERO prices, costs, or fees).
    let customerSent = false;
    if (customer.email && EMAIL_RE.test(customer.email)) {
      const custLink = `${baseUrl}/#/account/orders/${order.id}`;
      const custPreview = `We received your order ${order.order_code}. Tap to open your order chat.`;
      const custBody = `
        <p>Hi <b>${esc((customer.name || 'Customer').split(' ')[0])}</b>, we have received your order <b>${esc(order.order_code)}</b>.</p>
        <p><b>Delivery place:</b> ${esc(order.delivery_place)}<br><b>Preferred date:</b> ${esc(order.delivery_date)}</p>
        <ul style="margin-top:8px">${itemsHtml || '<li>See your items in the app</li>'}</ul>
        <p>We will message you in your order chat to confirm availability, delivery, and discuss details. You will also receive an email each time your order status changes.</p>`;
      const cr = await sendEmail({
        kind: 'order_customer',
        to: customer.email,
        replyTo: OWNER_EMAIL,
        subject: `📦 Order ${order.order_code} received · Bweretsa Express`,
        text: `${custPreview}\nOpen your order: ${custLink}`,
        html: wrapEmail(`Order received (${order.order_code})`, custBody, 'Open Order & Chat', custLink, custPreview),
      });
      customerSent = cr.ok;
    }

    if (!ownerResult.ok && !customerSent) {
      if (!ownerResult.configured) {
        return res.json({ sent: false, configured: false, orderCode: order.order_code, error: ownerResult.message });
      }
      return res.status(502).json({ sent: false, configured: true, orderCode: order.order_code, error: ownerResult.message });
    }
    return res.json({ sent: true, ownerSent: ownerResult.ok, customerSent, orderCode: order.order_code, provider: activeProvider() });
  } catch (err) {
    console.error('[notify-order] Failed:', err);
    return res.status(500).json({ sent: false, error: 'Server error' });
  }
});

// 2) Order status changed by staff -> email customer even when the app is closed (NO prices/fees).
const STATUS_COPY = {
  new: { subject: '📦 Order received', title: 'Your order is pending confirmation', text: 'We have received your order and will confirm details with you in chat soon.' },
  confirmed: { subject: '✅ Order confirmed', title: 'Your order is confirmed!', text: 'We have confirmed your order and are preparing for your market run.' },
  bought: { subject: '🛍️ Items bought', title: 'We have bought your items!', text: 'Your order has been bought from the market and is getting ready for delivery.' },
  on_the_way: { subject: '🚚 Order is on the way', title: 'Your order is in transit!', text: 'Your order is now in transit and heading to your delivery place.' },
  delivered: { subject: '🎉 Order delivered', title: 'Your order has been delivered!', text: 'Thank you for ordering with Bweretsa Express! You can rate your order in the app.' },
  cancelled: { subject: '❌ Order cancelled', title: 'Your order was cancelled', text: 'This order has been cancelled. Send us a message in chat if you have any questions.' },
};

app.post('/api/notify-status', async (req, res) => {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  if (!allowRequest(ip, 60)) return res.status(429).json({ sent: false, error: 'Too many requests' });

  const orderId = String(req.body?.orderId || '');
  const status = String(req.body?.status || '');
  const note = String(req.body?.message || '').trim().slice(0, 600);
  if (!UUID_RE.test(orderId) || !STATUS_COPY[status]) {
    return res.status(400).json({ sent: false, error: 'Invalid order id or status' });
  }

  try {
    const ctx = await authContext(req);
    if (ctx.error) return res.status(ctx.status).json({ sent: false, error: ctx.error });
    if (!ctx.isStaff) return res.status(403).json({ sent: false, error: 'Staff access required' });

    const orderRes = await fetch(`${SUPABASE_URL}/rest/v1/orders?id=eq.${orderId}&select=id,order_code,customer_id,delivery_place,delivery_date,status`, { headers: ctx.sbHeaders });
    const order = orderRes.ok ? (await orderRes.json())[0] : null;
    if (!order) return res.status(404).json({ sent: false, error: 'Order not found' });

    const custRes = await fetch(`${SUPABASE_URL}/rest/v1/customers?id=eq.${order.customer_id}&select=name,email`, { headers: ctx.sbHeaders });
    const customer = custRes.ok ? (await custRes.json())[0] : null;
    if (!customer || !EMAIL_RE.test(customer.email || '')) {
      return res.json({ sent: false, error: 'Customer has no email address' });
    }

    const copy = STATUS_COPY[status];
    const orderLink = `${getBaseUrl(req)}/#/account/orders/${order.id}`;
    const preview = note || copy.text;
    const subjectSuffix = note ? ` — "${shortSnippet(note, 36)}"` : '';
    const bodyHtml = `
      <p>Hi <b>${esc((customer.name || 'Customer').split(' ')[0])}</b>,</p>
      <p>${esc(copy.text)}</p>
      ${note ? `<div style="background:#F4F7FB;border-left:4px solid #FF7A00;padding:10px 14px;margin:12px 0;border-radius:6px"><b>Message from Bweretsa Express:</b><br>${esc(note)}</div>` : ''}
      <p style="font-size:13px;color:#5b6577">Order: <b>${esc(order.order_code)}</b> · Delivery place: ${esc(order.delivery_place)}</p>`;

    const result = await sendEmail({
      kind: 'status_customer',
      to: customer.email,
      replyTo: OWNER_EMAIL,
      subject: `${copy.subject}: ${order.order_code}${subjectSuffix}`,
      text: `${copy.title}\n${preview}\n\nOpen order in app: ${orderLink}`,
      html: wrapEmail(copy.title, bodyHtml, 'Open Order & Chat', orderLink, preview),
    });

    if (!result.ok) {
      if (!result.configured) return res.json({ sent: false, configured: false, error: result.message });
      return res.status(502).json({ sent: false, configured: true, provider: result.provider, error: result.message });
    }
    return res.json({ sent: true, configured: true, provider: result.provider, to: customer.email });
  } catch (err) {
    console.error('[notify-status] Failed:', err);
    return res.status(500).json({ sent: false, error: 'Server error' });
  }
});

// 3) Chat message sent -> email the other party (owner replies -> customer; customer sends -> owner).
app.post('/api/notify-message', async (req, res) => {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  if (!allowRequest(ip, 60)) return res.status(429).json({ sent: false, error: 'Too many requests' });

  const convId = String(req.body?.convId || '');
  const requestedSender = req.body?.sender === 'owner' ? 'owner' : req.body?.sender === 'customer' ? 'customer' : null;
  const preview = String(req.body?.body || '').trim().slice(0, 500) || '(Sent a photo)';
  if (!UUID_RE.test(convId)) return res.status(400).json({ sent: false, error: 'Invalid conversation id' });

  try {
    const ctx = await authContext(req);
    if (ctx.error) return res.status(ctx.status).json({ sent: false, error: ctx.error });

    const convRes = await fetch(`${SUPABASE_URL}/rest/v1/conversations?id=eq.${convId}&select=id,customer_id,order_id`, { headers: ctx.sbHeaders });
    const conv = convRes.ok ? (await convRes.json())[0] : null;
    if (!conv) return res.status(404).json({ sent: false, error: 'Conversation not found' });
    if (!ctx.isStaff && conv.customer_id !== ctx.me.id) {
      return res.status(403).json({ sent: false, error: 'Forbidden' });
    }

    // Security: only staff may send as 'owner'. If staff tests from the customer side, allow routing as 'customer'.
    const effectiveSender = ctx.isStaff
      ? (requestedSender === 'customer' ? 'customer' : 'owner')
      : 'customer';

    let orderCode = '';
    if (conv.order_id) {
      const ordRes = await fetch(`${SUPABASE_URL}/rest/v1/orders?id=eq.${conv.order_id}&select=order_code`, { headers: ctx.sbHeaders });
      const ord = ordRes.ok ? (await ordRes.json())[0] : null;
      if (ord?.order_code) orderCode = ord.order_code;
    }

    const baseUrl = getBaseUrl(req);
    const snippet = shortSnippet(preview, 44);
    const dedupeKey = `${effectiveSender}:${convId}:${snippet.toLowerCase()}`;

    if (effectiveSender === 'owner') {
      // Staff replied -> notify customer immediately (5s duplicate-message guard only).
      if (!allowChatEmail(dedupeKey)) return res.json({ sent: false, throttled: true });
      const custRes = await fetch(`${SUPABASE_URL}/rest/v1/customers?id=eq.${conv.customer_id}&select=name,email`, { headers: ctx.sbHeaders });
      const customer = custRes.ok ? (await custRes.json())[0] : null;
      if (!customer || !EMAIL_RE.test(customer.email || '')) {
        return res.json({ sent: false, error: 'Customer has no email address' });
      }
      const link = conv.order_id ? `${baseUrl}/#/account/orders/${conv.order_id}` : `${baseUrl}/#/account/messages?c=${conv.id}`;
      const orderTag = orderCode ? ` (${orderCode})` : '';
      const result = await sendEmail({
        kind: 'chat_customer',
        to: customer.email,
        replyTo: OWNER_EMAIL,
        subject: `💬 Reply${orderTag}: "${snippet}" · Bweretsa Express`,
        text: `Bweretsa Express replied${orderTag}:\n"${preview}"\n\nTap to reply in the app: ${link}`,
        html: wrapEmail(
          `New message${orderTag}`,
          `<p>Hi <b>${esc((customer.name || 'Customer').split(' ')[0])}</b>, Bweretsa Express replied to your message:</p>
           <div style="background:#F4F7FB;border-left:4px solid #FF7A00;padding:10px 14px;margin:12px 0;border-radius:6px">${esc(preview)}</div>`,
          'Open Chat & Reply',
          link,
          preview
        ),
      });
      return res.json({ sent: result.ok, configured: result.configured, provider: result.provider, error: result.ok ? undefined : result.message });
    }

    // Customer sent a message -> notify owner immediately (5s duplicate-message guard only).
    if (!allowChatEmail(dedupeKey)) return res.json({ sent: false, throttled: true });
    const link = conv.order_id ? `${baseUrl}/#/admin/orders/${conv.order_id}` : `${baseUrl}/#/admin/messages?c=${conv.id}`;
    const orderTag = orderCode ? ` (${orderCode})` : '';
    const result = await sendEmail({
      kind: 'chat_owner',
      to: OWNER_EMAIL,
      replyTo: ctx.me.email || null,
      subject: `💬 ${ctx.me.name || 'Customer'}${orderTag}: "${snippet}"`,
      text: `${ctx.me.name || 'Customer'} sent a message${orderTag}:\n"${preview}"\n\nTap to reply: ${link}`,
      html: wrapEmail(
        `Message from ${ctx.me.name || 'Customer'}${orderTag}`,
        `<div style="background:#F4F7FB;border-left:4px solid #FF7A00;padding:10px 14px;margin:12px 0;border-radius:6px">${esc(preview)}</div>`,
        'Reply in Admin Panel',
        link,
        preview
      ),
    });
    return res.json({ sent: result.ok, configured: result.configured, provider: result.provider, error: result.ok ? undefined : result.message });
  } catch (err) {
    console.error('[notify-message] Failed:', err);
    return res.status(500).json({ sent: false, error: 'Server error' });
  }
});

// Fast health endpoint used by the APK/web app to wake the server early.
app.get('/health', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.json({ ok: true, time: new Date().toISOString() });
});

// Explicitly serve manifest.webmanifest and sw.js with PWA headers for browsers and store packagers.
app.get('/manifest.webmanifest', (req, res) => {
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(STATIC_DIR, 'manifest.webmanifest'));
});

app.use(
  express.static(STATIC_DIR, {
    setHeaders(res, filePath) {
      if (filePath.endsWith('.webmanifest')) {
        res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
        res.setHeader('Access-Control-Allow-Origin', '*');
      }
      if (filePath.endsWith('sw.js')) {
        res.setHeader('Service-Worker-Allowed', '/');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Cache-Control', 'no-cache');
        return;
      }
      if (filePath.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'no-cache');
        return;
      }
      const hasVersion = Boolean(res.req?.originalUrl && /[?&]v=\d+/.test(res.req.originalUrl));
      if (filePath.endsWith('.js') || filePath.endsWith('.css')) {
        res.setHeader(
          'Cache-Control',
          hasVersion
            ? 'public, max-age=31536000, s-maxage=31536000, immutable'
            : 'public, max-age=300, s-maxage=600'
        );
        return;
      }
      if (/\.(jpg|jpeg|png|webp|svg|ico|woff2?|mp4)$/i.test(filePath)) {
        res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=604800');
      }
    },
  })
);

// SPA fallback for extensionless GET requests.
app.use((req, res, next) => {
  if (req.method !== 'GET' || path.extname(req.path)) {
    return next();
  }
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(STATIC_DIR, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Bweretsa Express listening at http://${HOST}:${PORT}`);
});
