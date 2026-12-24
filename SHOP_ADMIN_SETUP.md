# Shop order administration

Staff routes:
- /tvs/admin/orders — paid website orders, ready orders, picked up orders and payment review.
- /tvs/admin/picking — oldest unpicked orders first; confirm all line quantities before marking ready.

## Setup
Set a shared staff password of at least 4 characters (a longer, random password is recommended) in the Vercel project environment variable `SHOP_ADMIN_PASSWORD`, then redeploy. The orders API fails closed until configured. Sessions last 12 hours and use an HTTP-only cookie signed with a key derived from the server-only Square token. Five failed sign-in attempts per IP per 15 minutes are limited within each running instance. For reliable protection across serverless instances, configure a Vercel Firewall rate limit for the staff login API. A four-character password is weaker than a longer random password. Inventory remains available as before.

The existing Square access token and location ID are used. The Orders, Payments and Catalog read permissions and Orders write permissions are needed; Customer read is optional. No new database or Resend configuration is required. The first successful status update automatically creates the private Square order custom attribute `ds_shop_pick_status_v1`; status writes are saved through Square Order Custom Attributes. These are staff workflow statuses, not Square fulfillment or payment state changes, and do not notify customers.

The list is scoped to DS-SHOP orders with confirmed completed payments, sorted by paid time. Date ranges refer to recent Square order activity. Existing paid orders with no picking status appear as To pick; reconcile previously collected orders before using the picking queue. Orders with refunded or pending refund information appear as Payment review, not in the picking queue. SKU is retrieved from the current Square catalog, including for sold items when available.

## Smoke test
1. Verify the staff pages prompt for a password and the API does not return customer information before sign-in.
2. Sign in, find an existing known paid website order, and compare items, quantity, receipt and contact information to Square.
3. In Picking, confirm that all checkboxes are required before Mark Ready.
4. Mark a test order ready, refresh or use another device, and confirm it now shows Ready in Orders.
5. Only after handing over the merchandise, use Mark Picked Up.
6. An order with a recorded/pending refund must remain in Payment review and reject picking updates.
