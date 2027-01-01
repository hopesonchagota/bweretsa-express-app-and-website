// Flyer maker: a print page with the logo, website address and a QR code.
import { state, h, $, loadScript, toast } from '../lib.js?v=33';
import { setting } from '../data.js?v=33';
import { TAGLINE } from '../config.js?v=33';

export async function flyer(ctx) {
  const url = setting('site_url') || (location.origin + location.pathname);
  let qr = '';
  try { await loadScript('https://cdn.jsdelivr.net/npm/qrcode@1.5.3/build/qrcode.min.js'); qr = await window.QRCode.toDataURL(url, { width: 240, margin: 1 }); }
  catch { toast('The QR code could not be made (no internet). The flyer will show the address only.', 'error'); }
  const phone = setting('contact_phone'), email = setting('contact_email');
  const one = h`<div class="flyer"><img class="l" src="icons/bweretsa-logo-full.jpg" alt="Bweretsa Express"><h2>Bweretsa Express</h2><b>${TAGLINE}</b>
    ${qr ? h`<img class="qr" src="${qr}" alt="QR code to open the website">` : ''}<b>Scan to order</b><span>${url}</span>${phone ? h`<span>Phone: ${phone}</span>` : ''}${email ? h`<span>${email}</span>` : ''}<small>Thank you for trusting Bweretsa Express.</small></div>`;
  ctx.render(h`<div class="no-print"><h1>Flyer maker</h1><p class="muted">Four flyers fit on one A4 page. Set your website address in Business settings so the QR code opens the right page.</p><button class="btn" onclick="window.print()">Print flyers</button></div>
  <div class="flyers" style="margin-top:12px">${one}${one}${one}${one}</div>`);
}
