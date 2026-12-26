// Browser smoke test with a mock database. Run: node tests/browser/smoke.mjs   (needs Playwright + Chromium)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const mock = fs.readFileSync(path.join(here, 'mock-supabase.js'), 'utf8');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]); const f = path.join(root, p === '/' ? 'index.html' : p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('no'); }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}/`;

const browser = await chromium.launch();
let failures = 0; const errors = [];
const check = (ok, msg) => { if (!ok) { failures++; console.log('  FAIL:', msg); } else console.log('  ok  :', msg); };

async function newPage() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  await ctx.route('**/supabase.js', (r) => r.fulfill({ contentType: 'text/javascript', body: mock }));
  await ctx.route('**/js/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: "export const SUPABASE_URL='https://mock.local';export const SUPABASE_ANON_KEY='mock';export const SITE_NAME='Bweretsa Express';export const TAGLINE='Shop. Order. Get it delivered.';export const SLOGAN='You place an order for me, I move, I deliver.';" }));
  await ctx.route(/fonts\.(googleapis|gstatic)\.com|qrcode|i\.ytimg/, (r) => r.abort());
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push('console: ' + m.text()); });
  return page;
}
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(250); };
const text = (page) => page.locator('#outlet').innerText();
async function signIn(page, email, pw, admin = false) {
  await go(page, admin ? '#/admin/login' : '#/login');
  await page.fill('#em', email); await page.fill('#pw', pw); await page.click('button[type=submit]'); await page.waitForTimeout(500);
}

console.log('\n== Visitor ==');
let page = await newPage();
await page.goto(base); await page.waitForTimeout(600);
check((await text(page)).includes('Shop. Order. Get it delivered.'), 'welcome screen shows the tagline');
for (const [h, expect] of [['#/how', 'Browse products'], ['#/agree', 'Agree and continue'], ['#/shop', 'Irish potatoes'], ['#/search?q=oil', 'Cooking oil'], ['#/prices', 'Loyalty discounts'], ['#/help', 'How do I place an order'], ['#/terms', 'Terms of use'], ['#/privacy', 'Privacy notice'], ['#/stories', 'Customer stories'], ['#/partners', 'Chef Manz'], ['#/about', 'Hopeson Chagota'], ['#/login', 'Sign in'], ['#/forgot', 'Forgot your password'], ['#/admin/login', 'Staff sign in']]) {
  await go(page, h); check((await text(page)).includes(expect), `${h} renders "${expect}"`);
}
await go(page, '#/shop'); await page.click('[data-add]'); await go(page, '#/cart');
check(/Irish potatoes|Cooking oil/.test(await text(page)), 'cart holds the added product');
await go(page, '#/review'); await page.waitForTimeout(200);
check(page.url().includes('login'), 'review order sends a visitor to sign in');
await go(page, '#/admin'); check(page.url().includes('admin/login'), 'staff area sends a visitor to staff sign in');
await go(page, '#/search?q=zzzz'); check((await text(page)).includes('No results'), 'search with no results offers a request');

console.log('\n== Registration ==');
await go(page, '#/register'); await page.waitForTimeout(200);
check(page.url().includes('agree'), 'registration needs the privacy agreement first');
await page.click('#yes'); await page.waitForTimeout(200);
await page.fill('#nm', 'Test Person'); await page.fill('#ph', '0999123456'); await page.fill('#em', 'new@bx.test'); await page.fill('#pw', 'longpass1'); await page.fill('#pw2', 'longpass1'); await page.click('button[type=submit]'); await page.waitForTimeout(400);
check((await text(page)).includes('Check your email'), 'registration asks the person to verify their email');

console.log('\n== Customer ==');
page = await newPage(); await page.goto(base); await page.waitForTimeout(400);
await signIn(page, 'cust@bx.test', 'pass1234');
await go(page, '#/'); check((await text(page)).includes('Hello, Chikondi'), 'dashboard greets the customer');
await go(page, '#/shop'); await page.locator('[data-add]').first().click(); await page.locator('[data-add]').nth(1).click();
await go(page, '#/review'); check((await text(page)).includes('Estimated service fee: MWK 9,000'), 'review shows the estimated fee for Mitundu + Town (MWK 9,000)');
await page.fill('#dp', 'LUANAR hostel'); await page.click('button[type=submit]'); await page.waitForTimeout(500);
check(page.url().includes('handoff'), 'confirming the order opens the WhatsApp hand-off');
const wa = await page.getAttribute('#wa', 'href');
check(/^https:\/\/wa\.me\/265988609202\?text=/.test(wa || ''), 'WhatsApp link uses 265988609202');
check(decodeURIComponent(wa).includes('Irish potatoes') && decodeURIComponent(wa).includes('BX-ORD-0001'), 'WhatsApp message lists the items and the order reference');
await page.click('a.btn.navy'); await page.waitForTimeout(300);
check((await text(page)).includes('Order saved'), 'guidance screen after sending');
await go(page, '#/account/orders'); check((await text(page)).includes('BX-ORD-0001') && (await text(page)).includes('Pending'), 'order appears as Pending in My orders');
await page.click('text=Track order'); await page.waitForTimeout(400);
check((await text(page)).includes('waiting for the business to confirm your WhatsApp'), 'order detail says it is waiting for confirmation');
check((await text(page)).includes('Chat about this order'), 'order detail has the in-app chat');
for (const [h, expect] of [['#/account', 'Privacy requests'], ['#/account/profile/edit', 'Change password'], ['#/account/notifications', 'Notifications'], ['#/account/messages', 'Chat with us']]) { await go(page, h); check((await text(page)).includes(expect), `${h} renders`); }
await go(page, '#/admin'); check(!(await text(page)).includes('Dashboard'), 'a customer cannot open the staff dashboard');

console.log('\n== Owner ==');
page = await newPage(); await page.goto(base); await page.waitForTimeout(300);
// make sure the order exists in this browser's mock database by creating one as customer first
await signIn(page, 'cust@bx.test', 'pass1234'); await go(page, '#/shop'); await page.locator('[data-add]').first().click(); await go(page, '#/review'); await page.fill('#dp', 'Bunda'); await page.click('button[type=submit]'); await page.waitForTimeout(500);
await page.evaluate(() => document.getElementById('logoutBtn')?.click()); await page.waitForTimeout(300); await page.click('[data-yes]').catch(() => {}); await page.waitForTimeout(300);
await signIn(page, 'owner@bx.test', 'pass1234', true);
check((await text(page)).includes('Dashboard'), 'owner reaches the dashboard through staff sign in');
for (const [h, expect] of [['#/admin/orders', 'New order for a customer'], ['#/admin/products', 'Add product'], ['#/admin/products/new', 'Internal only'], ['#/admin/categories', 'Add category'], ['#/admin/pricing', 'Internal pricing'], ['#/admin/customers', 'Customers'], ['#/admin/reports', 'Most requested items'], ['#/admin/staff', 'What each role can do'], ['#/admin/settings', 'Introduction video'], ['#/admin/privacy', 'Privacy requests'], ['#/admin/profile', 'My staff profile'], ['#/admin/trip', 'Shopping list'], ['#/admin/messages', 'Messages'], ['#/admin/reviews', 'Add testimonial'], ['#/admin/partners', 'Standing'], ['#/admin/discounts', 'Loyalty discounts'], ['#/admin/flyer', 'Flyer maker']]) {
  await go(page, h); check((await text(page)).includes(expect), `${h} renders "${expect}"`);
}
await go(page, '#/admin/orders'); await page.click('tr.click'); await page.waitForTimeout(400);
check((await text(page)).includes('Update status'), 'owner opens an order');
await page.selectOption('#s', 'bought'); await page.fill('#msg', 'Bought at Mitundu today'); await page.fill('#int', 'Supplier gave a discount'); await page.click('#sf button[type=submit]'); await page.waitForTimeout(500);
let t = await text(page);
check(t.includes('Bought at Mitundu today') && t.includes('Supplier gave a discount'), 'status update shows the customer message and the internal note to staff');
const dump = await page.evaluate(() => JSON.stringify({ hist: window.__mockdb.order_status_history, notes: window.__mockdb.order_staff_notes }));
check(dump.includes('Bought at Mitundu today'), 'customer-visible message is stored in the status history');
await go(page, '#/admin/products/new'); await page.fill('#nm', 'Fresh tomatoes'); await page.fill('#un', 'kg'); await page.fill('#bp', '900'); await page.click('#f button[type=submit]'); await page.waitForTimeout(500);
check((await text(page)).includes('Fresh tomatoes'), 'owner adds a product');
const internal = await page.evaluate(() => JSON.stringify(window.__mockdb.product_internal));
check(internal.includes('900'), 'internal buying price is stored in the internal table');
await go(page, '#/shop'); const shopText = await text(page);
check(shopText.includes('Fresh tomatoes') && !shopText.includes('900'), 'customers see the new product but not the buying price');

console.log('\n== Catalogue staff (limited role) ==');
page = await newPage(); await page.goto(base); await page.waitForTimeout(300);
await signIn(page, 'cat@bx.test', 'pass1234', true);
check((await text(page)).includes('Dashboard'), 'catalogue staff can sign in to the staff area');
await go(page, '#/admin/products'); check((await text(page)).includes('Add product'), 'catalogue staff can manage products');
await go(page, '#/admin/orders'); check((await text(page)).includes('does not have access'), 'catalogue staff cannot open orders');
await go(page, '#/admin/settings'); check((await text(page)).includes('does not have access'), 'catalogue staff cannot open settings');
await go(page, '#/admin/products/new'); check(!(await text(page)).includes('Internal only'), 'catalogue staff do not see internal price fields');

await browser.close(); server.close();
console.log('\nPage errors:', errors.length ? '\n' + errors.join('\n') : 'none');
console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll checks passed');
process.exit(failures || errors.length ? 1 : 0);
