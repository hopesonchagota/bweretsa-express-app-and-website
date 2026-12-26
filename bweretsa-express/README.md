# Bweretsa Express: website and app

You place an order, we buy it at the market, and we deliver it. This folder is the **complete website and installable app**.
It needs **no build tools and no paid services**. You upload the files to a free host and connect one free database.

**What you get**

- A website that also installs on a phone like an app (works with weak internet).
- Customers: welcome screens, sign-up with email, product catalogue with categories and search, cart, review order,
  **WhatsApp hand-off**, order tracking (Pending, Bought, In Transit, Delivered), notifications, in-app help chat, profile and privacy requests.
- Staff area: orders and status updates (with a message the customer sees and a private internal note), products, categories,
  internal buying prices (hidden from customers), customers, trip planner, reports, staff accounts and roles,
  testimonials, gallery and partners uploads, loyalty discounts, flyer maker with QR code, settings, privacy requests and audit log.
- **No online payment.** The app never takes money. Staff only record what was paid.

**Free tools used:** Supabase free plan (database, login, photos, live chat) and any free static host (Netlify, Cloudflare Pages, Vercel or GitHub Pages).
Free plans have limits that change from time to time, so check the current limits on their websites before you rely on them.

---

## Setup in 8 steps (about 45 minutes)

### 1. Create the free database (Supabase)
1. Go to <https://supabase.com> and create a free account.
2. Click **New project**. Choose a name (for example *bweretsa*), make a strong database password and save it, and choose the region closest to Malawi.
3. Wait until the project is ready.

### 2. Build the tables
1. In Supabase open **SQL Editor** > **New query**.
2. Open the file `supabase/schema.sql` from this folder, copy **everything**, paste it, and press **Run**.
3. You should see "Success". You can run it again later; it will not delete your data.

### 3. Set up email sign-in
1. Supabase > **Authentication** > **Providers**: make sure **Email** is on and **Confirm email** is **on** (customers must verify their email).
2. Supabase > **Authentication** > **URL Configuration**: you will fill **Site URL** in step 6, after the site is online.
3. Note: Supabase's built-in email sender has a small hourly limit. That is fine for starting. If many people register at once, add a free email service under *Authentication > SMTP Settings* later.

### 4. Connect the app to the database
1. Supabase > **Project Settings** > **API**. Copy the **Project URL** and the **anon public** key.
2. Open `js/config.js` and paste them in place of the two `PASTE_...` lines. (Never use the *service_role* key.)

### 5. Put the website online (free)
Pick one:
- **Netlify (easiest):** go to <https://app.netlify.com/drop> and drag this whole folder onto the page. You get a free web address.
- **Cloudflare Pages / Vercel / GitHub Pages:** create a project and upload the folder. Build command: none. Output folder: the root.

### 6. Tell Supabase your website address
Supabase > **Authentication** > **URL Configuration**: set **Site URL** to your website address (for example `https://bweretsa.netlify.app`)
and add the same address under **Redirect URLs**. Without this, email verification links will not come back to your site.

### 7. Make yourself the owner
1. Open your website, tap **Get started**, agree, and register with **your own email**. Open the verification link in your email.
2. In Supabase > SQL Editor run (use your email):
   ```sql
   update public.customers set role = 'owner' where email = 'YOUR-EMAIL-HERE';
   ```
3. Open **Staff sign in** (link in the footer, or `#/admin/login`) and sign in.

### 8. Fill in your business
In the staff area:
1. **Business settings**: phone, email, WhatsApp number (it starts as 0988609202), website address, payment instructions, fares and the introduction video.
2. **Categories** and **Products**: add photos and descriptions. Archive the sample products you do not sell.
3. **Internal pricing**: add buying prices (customers never see these).
4. **Partners**, **Reviews & photos**: upload logos, testimonials and gallery photos (only with consent).
5. **Staff accounts**: staff first register on the website, then you give them a role.
6. Place a **test order** as a customer (use a second email), update it from the staff area, and check that the customer sees the updates.

---

## Staff roles
| Role | Can use |
|---|---|
| Owner | Everything, including staff accounts and the audit log |
| Manager | Everything except staff accounts and the audit log |
| Order staff | Orders, messages, customers |
| Catalogue staff | Products and categories |

The rules are enforced by the database, not only by the screens.

## Updating the app later
Change files, upload the folder again, and change `CACHE = 'bx-v1'` in `sw.js` to `bx-v2` (then `bx-v3`...) so phones pick up the new files.

## Backups
Staff area > Business settings > **Export all data (CSV)**. Do this every Friday. Also check Supabase's current rules about backups and about projects that are not used for a long time.

## Running the tests (optional, for a developer)
```
npm test                           # pricing rules (no browser needed)
node tests/browser/smoke.mjs       # opens every screen in a browser with a pretend database (needs Playwright)
```

## Important honesty notes
- The screens and rules were tested in a browser against a **pretend database**. They were **not** tested against a live Supabase project.
  Your first real test order (step 8.6) is the final check. If something does not work, the browser console (F12) shows the message.
- The legal pages (Terms and Privacy) are **starting texts**. Have them checked before launch.
- WhatsApp sending only opens WhatsApp with the message ready. The customer must press **Send**. The business then marks the order as "WhatsApp message received" in the staff area.
- See `ASSUMPTIONS.md` for every choice that was made where the blueprint or your instructions were silent.
