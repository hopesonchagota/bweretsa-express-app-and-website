// Small pieces used by several pages.
import { sb, h, raw, mwk, num, fmtDateTime, fmtDate, STATUS_LABEL, PAY_LABEL, STEPS, AVAIL_LABEL, cart, on, toast, state } from '../lib.js?v=36';
import { marketName } from '../data.js?v=36';

export const stars = (n) => h`<span class="stars" aria-label="${n} out of 5 stars">${'\u2605'.repeat(Math.round(n))}${'\u2606'.repeat(5 - Math.round(n))}</span>`;

export function itemsTable(items, { showPrice = false } = {}) {
  return h`<div class="tablewrap"><table><thead><tr><th>Item</th><th class="num">Quantity</th><th>Source</th><th>Note</th>${showPrice ? h`<th class="num">Actual price</th>` : ''}</tr></thead><tbody>
    ${items.map((i) => h`<tr><td>${i.item_name}</td><td class="num">${num(i.quantity)} ${i.unit}</td><td>${marketName(i.market) || '-'}</td><td>${i.note || ''}</td>${showPrice ? h`<td class="num">${i.actual_price != null ? mwk(i.actual_price) : '-'}</td>` : ''}</tr>`)}
  </tbody></table></div>`;
}

export function feeBreakdown(o) {
  if (o.status === 'new' && !o.whatsapp_received) {
    return h`<div class="summary">
      <b>Pricing: Halfway transport (negotiable)</b>
      <p class="small" style="margin:6px 0 0">Basic strategy is <b>half of the transport cost</b>, negotiated based on the amount of goods (less for small goods, higher for larger loads). Final fee and real market cost of the goods will be agreed directly with you before buying.</p>
    </div>`;
  }
  return h`<div class="summary">
    <div class="row between"><span>Agreed service fee</span><b>${mwk(o.base_fee)}</b></div>
    ${Number(o.discount_amount) > 0 ? h`<div class="row between"><span>Loyalty discount (${num(o.discount_percent)}%)</span><b>- ${mwk(o.discount_amount)}</b></div>` : ''}
    ${Number(o.extra_fee) > 0 ? h`<div class="row between"><span>Load adjustment</span><b>${mwk(o.extra_fee)}</b></div>` : ''}
    <div class="row between"><span><b>Total service fee</b></span><b>${mwk(o.total_service_fee)}</b></div>
    <div class="row between small"><span>Cost of the goods (confirmed by the owner, paid separately)</span><span>${o.goods_cost_actual != null ? mwk(o.goods_cost_actual) : 'to be confirmed'}</span></div>
  </div>`;
}

/** What the customer should read about the order status */
export function statusText(o) {
  if (o.status === 'new') return o.whatsapp_received
    ? 'Pending: your order has been received. Chat with us below to confirm your order.'
    : 'Pending: order placed in the app. Waiting for Bweretsa Express to confirm and chat with you.';
  return { confirmed: 'Confirmed.', bought: 'Bought: your items have been bought.', on_the_way: 'In Transit: your order is on its way.',
    delivered: 'Delivered.', paid: 'Delivered and completed. Thank you.', cancelled: 'Cancelled.' }[o.status] || STATUS_LABEL[o.status];
}

export function trackBar(status) {
  if (status === 'cancelled') return h`<p><span class="badge st-cancelled">Cancelled</span></p>`;
  const cur = Math.max(0, STEPS.indexOf(status === 'paid' ? 'delivered' : status === 'confirmed' ? 'new' : status));
  return h`<div class="track" role="list">${STEPS.map((s, i) => h`<div class="s ${i < cur || (i === cur && status === 'paid') ? 'done' : i === cur ? 'now' : ''}" role="listitem"><i>${i < cur ? '\u2713' : i + 1}</i>${STATUS_LABEL[s]}</div>`)}</div>`;
}

export function timeline(history) {
  return h`<ol class="small" style="padding-left:18px;margin:0">${history.map((x) => h`<li><b>${STATUS_LABEL[x.status] || x.status}</b> &middot; ${fmtDateTime(x.changed_at)}${x.message ? h`<br><span>${x.message}</span>` : ''}</li>`)}</ol>`;
}

export function payInfo(o, payments = []) {
  const paid = payments[0];
  return h`<p class="small">How you plan to pay: <b>${PAY_LABEL[o.payment_method] || o.payment_method}</b>. Payment is made to the business directly, outside the app.</p>
    ${paid ? h`<p class="ok">Payment recorded: ${mwk(paid.amount_received)} by ${PAY_LABEL[paid.method]} on ${fmtDate(paid.received_at)}.</p>` : h`<p class="small muted">No payment has been recorded yet.</p>`}`;
}

/** Customer-only summary with ZERO prices, costs, fees, or payment amounts. */
export function customerOrderInfo(o, payments = []) {
  const paid = payments[0];
  return h`<div class="summary">
    <p style="margin:0 0 8px"><b>Pricing is discussed in chat</b></p>
    <p class="small" style="margin:0 0 8px">We do not show prices, costs, or fees in the app. Use the order chat below to talk with us directly.</p>
    <p class="small" style="margin:0">Preferred payment: <b>${PAY_LABEL[o.payment_method] || o.payment_method}</b> (paid directly outside the app).</p>
    ${paid ? h`<p class="ok small" style="margin:8px 0 0">Payment confirmed on ${fmtDate(paid.received_at)} (${PAY_LABEL[paid.method]}).</p>` : ''}
  </div>`;
}

/** Load an order's extras in one go */
export async function loadOrderBundle(id) {
  const [o, items, hist, pays, conv, fb] = await Promise.all([
    sb.from('orders').select('*').eq('id', id).maybeSingle(),
    sb.from('order_items').select('*').eq('order_id', id).order('created_at'),
    sb.from('order_status_history').select('*').eq('order_id', id).order('changed_at'),
    sb.from('payments').select('*').eq('order_id', id).order('received_at', { ascending: false }),
    sb.from('conversations').select('*').eq('order_id', id).maybeSingle(),
    sb.from('feedback').select('*').eq('order_id', id).maybeSingle(),
  ]);
  if (o.error) throw o.error;
  return { order: o.data, items: items.data || [], history: hist.data || [], payments: pays.data || [], conv: conv.data, feedback: fb.data };
}

// ---------- product cards (no prices from staff, no internal costs) ----------
export function productCard(p) {
  const out = p.availability === 'out';
  return h`<div class="card product">
    <a href="#/product/${p.id}">${p.image_url ? h`<img class="pimg" src="${p.image_url}" alt="${p.name}">` : h`<div class="noimg" aria-hidden="true">&#128722;</div>`}</a>
    <div class="pad"><a href="#/product/${p.id}" style="text-decoration:none"><b>${p.name}</b></a>
      <span class="small muted">${p.unit ? 'Sold by: ' + p.unit : ''}${p.market ? ' · ' + marketName(p.market) : ''}</span>
      <span><span class="badge av-${p.availability}">${AVAIL_LABEL[p.availability]}</span></span>
      <div style="margin-top:auto;padding-top:8px"><button class="btn sm block" data-add="${p.id}" ${out ? 'disabled' : ''}>${out ? 'Out of stock' : 'Add to order'}</button></div></div></div>`;
}
export function bindProductActions(root, list) {
  on(root, 'click', '[data-add]', (e, b) => {
    const p = list.find((x) => x.id === b.dataset.add); if (!p) return;
    cart.add({ product_id: p.is_catalog ? null : p.id, name: p.name, unit: p.unit || 'piece', qty: 1, market: p.market || '', image: p.image_url || '' });
    toast(`${p.name} added to your order.`, 'success');
  });
}
