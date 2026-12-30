import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './bweretsa-express/js/config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STATIC_DIR = path.join(__dirname, 'bweretsa-express');
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const OWNER_EMAIL = process.env.OWNER_EMAIL || 'hopesonchagota@gmail.com';
const EMAIL_FROM = process.env.EMAIL_FROM || 'Bweretsa Express <onboarding@resend.dev>';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

// Simple per-IP in-memory rate limit to prevent email spam.
const hits = new Map();
function allowRequest(ip) {
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;
  const recent = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  if (recent.length >= 25) return false;
  recent.push(now);
  hits.set(ip, recent);
  return true;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

// Notify the business owner by email whenever a customer places a new order in the app.
app.post('/api/notify-order', async (req, res) => {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  if (!allowRequest(ip)) {
    return res.status(429).json({ sent: false, error: 'Too many requests' });
  }

  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) {
    return res.status(401).json({ sent: false, error: 'Sign in required' });
  }
  const orderId = String(req.body?.orderId || '');
  if (!UUID_RE.test(orderId)) {
    return res.status(400).json({ sent: false, error: 'Invalid order id' });
  }

  try {
    const sbHeaders = { apikey: SUPABASE_ANON_KEY, Authorization: auth };
    const [orderRes, itemsRes] = await Promise.all([
      fetch(`${SUPABASE_URL}/rest/v1/orders?id=eq.${orderId}&select=*`, { headers: sbHeaders }),
      fetch(`${SUPABASE_URL}/rest/v1/order_items?order_id=eq.${orderId}&select=item_name,quantity,unit,market,note&order=created_at`, { headers: sbHeaders }),
    ]);
    if (!orderRes.ok) {
      return res.status(403).json({ sent: false, error: 'Order could not be verified' });
    }
    const orders = await orderRes.json();
    const order = orders[0];
    if (!order) {
      return res.status(404).json({ sent: false, error: 'Order not found' });
    }
    const items = itemsRes.ok ? await itemsRes.json() : [];

    // Fetch customer details (RLS restricts to the owner of the order or staff).
    let customer = {};
    const custRes = await fetch(`${SUPABASE_URL}/rest/v1/customers?id=eq.${order.customer_id}&select=name,phone,email`, { headers: sbHeaders });
    if (custRes.ok) {
      const custs = await custRes.json();
      customer = custs[0] || {};
    }

    const resendKey = process.env.RESEND_API_KEY;
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    const orderLink = `${baseUrl}/#/admin/orders/${order.id}`;

    if (!resendKey) {
      console.log(`[notify-order] New order ${order.order_code} (${order.id}) ready for ${OWNER_EMAIL} — RESEND_API_KEY not set.`);
      return res.json({ sent: false, configured: false, orderCode: order.order_code });
    }

    const itemsHtml = items
      .map(
        (i) =>
          `<li><b>${esc(i.item_name)}</b> — ${esc(i.quantity)} ${esc(i.unit)}${i.note ? ` <i>(${esc(i.note)})</i>` : ''}</li>`
      )
      .join('');

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#14213d">
        <h2 style="color:#0B2545;margin-bottom:4px">New Order: ${esc(order.order_code)}</h2>
        <p style="margin-top:0;color:#5b6577">Placed inside the Bweretsa Express app.</p>
        <table style="width:100%;border-collapse:collapse;margin:14px 0;font-size:14px">
          <tr><td style="padding:6px 0;color:#5b6577">Customer</td><td style="padding:6px 0"><b>${esc(customer.name || 'Customer')}</b></td></tr>
          <tr><td style="padding:6px 0;color:#5b6577">Phone</td><td style="padding:6px 0">${esc(customer.phone || '-')}</td></tr>
          <tr><td style="padding:6px 0;color:#5b6577">Email</td><td style="padding:6px 0">${esc(customer.email || '-')}</td></tr>
          <tr><td style="padding:6px 0;color:#5b6577">Delivery place</td><td style="padding:6px 0">${esc(order.delivery_place)}</td></tr>
          <tr><td style="padding:6px 0;color:#5b6577">Preferred date</td><td style="padding:6px 0">${esc(order.delivery_date)}${order.urgent ? ' <b>(URGENT)</b>' : ''}</td></tr>
          <tr><td style="padding:6px 0;color:#5b6577">Payment plan</td><td style="padding:6px 0">${esc(order.payment_method)}</td></tr>
        </table>
        <h3 style="color:#0B2545;margin-bottom:6px">Items</h3>
        <ul style="margin-top:0">${itemsHtml || '<li>See items in the app</li>'}</ul>
        ${order.notes ? `<p><b>Customer note:</b> ${esc(order.notes)}</p>` : ''}
        <p style="margin:22px 0">
          <a href="${esc(orderLink)}" style="display:inline-block;background:#FF7A00;color:#0B2545;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:700">
            Open &amp; Confirm Order in App
          </a>
        </p>
        <p style="font-size:12px;color:#5b6577">Tap the button above to open this order, confirm it, and chat with the customer to agree on the halfway-transport service fee.</p>
      </div>`;

    const mailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to: [OWNER_EMAIL],
        subject: `New Bweretsa Express order ${order.order_code} from ${customer.name || 'a customer'}`,
        html,
      }),
    });

    if (!mailRes.ok) {
      const errText = await mailRes.text();
      console.error('[notify-order] Email provider error:', mailRes.status, errText);
      return res.status(502).json({ sent: false, configured: true, error: 'Email provider error' });
    }

    return res.json({ sent: true, configured: true, orderCode: order.order_code });
  } catch (err) {
    console.error('[notify-order] Failed:', err);
    return res.status(500).json({ sent: false, error: 'Server error' });
  }
});

// Ensure proper MIME type for the PWA web manifest and avoid stale service worker / HTML caching.
app.use(
  express.static(STATIC_DIR, {
    setHeaders(res, filePath) {
      if (filePath.endsWith('.webmanifest')) {
        res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      }
      if (filePath.endsWith('sw.js') || filePath.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'no-cache');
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
