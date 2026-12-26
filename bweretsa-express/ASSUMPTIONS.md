# Assumptions and decisions

Things the blueprint or the instructions did not settle, and what was chosen. Each can be changed.

1. **WhatsApp hand-off is ON by default** (blueprint: WhatsApp remains the order hand-off). It only opens WhatsApp with the order message ready; the customer presses Send. Turn it off in Business settings. Support chat stays inside the app.
2. **Order destination number** starts as 0988609202 and the business phone as 0897470024 (from the blueprint). They are settings. Numbers are changed to 265... for WhatsApp links.
3. **Sign-in is by email and password** (your instruction). Phone sign-in would need a paid SMS service. The phone number is collected for delivery calls.
4. **Order status labels** follow the blueprint: Pending, Bought, In Transit, Delivered (plus Cancelled and "Delivered and paid"). The database also keeps a spare "Confirmed" status that the screens do not offer.
5. **An order is saved at once** when the customer confirms, labelled Pending and "waiting for the business to confirm your WhatsApp message". It becomes "received" only when staff tick **WhatsApp message received**. (Blueprint open question: how staff mark a WhatsApp order as received.)
6. **Service fee, loyalty discounts, trip planner, reports and the flyer maker are kept** from your business model. The review screen shows only an *estimated* service fee, can be switched off, and never shows internal costs. Goods are paid separately and confirmed by the business.
7. **Prices:** products show no price unless staff type an optional *guide price*. Buying prices and supplier notes live in a separate internal table that only owner and manager can read.
8. **Collection instead of delivery** is switched off by default (blueprint open question). Turn it on in settings.
9. **Roles** are Owner, Manager, Order staff and Catalogue staff, enforced in the database.
10. **Brand:** deep navy, bright orange and green with a "B" mark for the app icon and favicon, as in the blueprint. The original basket logo is kept in `logo-basket.svg`. Replace `logo-mark.svg` to change the logo.
11. **Legal text** (Terms, Privacy) is a starting draft and must be reviewed.
12. **Not included:** push notifications (they would need extra setup), online payment (by design), GPS tracking, native app-store apps.
13. **Loyalty defaults** (5%, 10%, 15% after 3, 6, 10 completed orders in 90 days) are suggestions; edit them in Discounts.
14. **Customer account disabling** stops new orders. Customers' data can be exported or merged by the owner or manager.
15. **Free tier limits** (storage, emails per hour, inactivity) change over time. Check them before launch.
