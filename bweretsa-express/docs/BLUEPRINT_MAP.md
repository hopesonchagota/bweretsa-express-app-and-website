# Blueprint to app map

| Blueprint screen | Where it is |
|---|---|
| Welcome / splash | `#/` (visitors) |
| How it works | `#/how` |
| Privacy agreement (Agree / Decline) | `#/agree` |
| Registration | `#/register` |
| Sign in, forgot password | `#/login`, `#/forgot`, `#/reset` |
| Customer dashboard (search, categories, featured, active orders) | `#/` (signed in) |
| Product catalogue and categories | `#/shop`, `#/shop/c/:id` |
| Search | `#/search` |
| Product details | `#/product/:id` |
| Cart | `#/cart` |
| Review order | `#/review` |
| WhatsApp hand-off and order guidance | `#/handoff/:id`, `#/sent/:id` |
| My orders (current, past, history, order again) | `#/account/orders` |
| Order tracking and details | `#/account/orders/:id` |
| Notifications | `#/account/notifications` |
| Profile, edit profile, privacy requests | `#/account`, `#/account/profile/edit` |
| Help, terms, privacy | `#/help`, `#/terms`, `#/privacy` |
| Sign out confirmation | Sign out button |
| Admin sign in (separate) | `#/admin/login` |
| Admin dashboard, orders, order details and status update | `#/admin`, `#/admin/orders`, `#/admin/orders/:id` |
| Products, add and edit, archive | `#/admin/products`, `#/admin/products/new`, `#/admin/products/:id` |
| Categories | `#/admin/categories` |
| Internal pricing | `#/admin/pricing` |
| Customers and customer profile | `#/admin/customers`, `#/admin/customers/:id` |
| Reports | `#/admin/reports` |
| Staff users and roles | `#/admin/staff` |
| Business and WhatsApp settings | `#/admin/settings` |
| Privacy requests and audit log | `#/admin/privacy` |
| Admin profile and security | `#/admin/profile` |
| Extras from the business model | Trip planner, messages, reviews and uploads, partners, discounts, flyer maker |
