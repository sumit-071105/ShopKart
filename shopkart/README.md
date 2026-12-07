# ShopKart 3.0 — MERN e-commerce college demo

This upgrade is built on the **ShopKart voice-reviews ZIP** and preserves the existing ratings, text reviews, and optional recorded voice reviews.

## Features — ShopKart 4.0 upgrade
- Everything in the voice-review base: storefront, login, cart, wishlist, reviews, voice recordings, coupons, admin dashboard, Razorpay test checkout and Gemini assistant
- Product comparison (up to four), recently viewed products and catalogue-based recommendations
- Indian PIN code delivery estimator (demo estimate only; not connected to courier APIs)
- Product questions and answers (customers ask; admin answers)
- Loyalty points (1 point per ₹100 order) and demo points redemption (100 points = ₹100 demo value; not cash)
- Customer notification centre for order and return updates
- Return request workflow with admin approval/rejection/refund-status management (does not issue a real payment refund)
- Scheduled flash sales with admin creation and discounted order pricing
- Sales analytics, average order value and low-stock alerts
- Responsive ShopKart storefront and original SVG logo
- Product search, categories, sorting and pagination
- Cart, customer sign-up/login, profile, order history and status-based order tracking
- Persistent per-user wishlist
- Star ratings, written reviews, voice reviews and helpful votes
- Coupon validation and admin coupon management
- Separate admin-only dashboard with products, inventory, order status, users, sales overview and low-stock list
- Free **demo order** option (no real money)
- Optional **Razorpay** checkout with test credentials (requires internet and credentials)
- Optional **Gemini** product assistant (requires internet and API key)

## How to run on Windows in VS Code
1. Extract the ZIP and open the inner `shopkart` folder in VS Code.
2. Copy your **existing** `server/.env` into this project's `server` folder. Keep your old `MONGO_URI` and `JWT_SECRET` to retain existing data and logins. Add optional keys from `.env.example` as needed.
3. Terminal 1:
   ```
   cd server
   npm install
   npm run dev
   ```
4. Terminal 2:
   ```
   cd client
   npm install
   npm run dev
   ```
5. Open http://localhost:5173

**Important:** Do not run `npm run seed` against your existing MongoDB; the seed script may erase products or users. No seed command is required for an existing database. Do not commit `.env` or `node_modules` to GitHub.

## Admin access
Existing admin users stay admin. New registrations are customers by default. Use an existing admin account; never give admin access to public sign-ups. Admin routes are checked server-side.

## Payments
- The **demo order** button creates a simulated payment. It does **not** charge any money.
- Razorpay requires `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in `server/.env`. For college demonstration, use **test-mode** keys only. The server creates a Razorpay order, verifies payment signature, checks the captured payment and amount, and then records the order.
- Payment flow is a **prototype** and is not production-hardened: stock/coupon updates are not fully transactional and failed post-payment stock updates require manual handling. Do not enable live payments without adding webhooks, reconciliation, MongoDB transactions/idempotency protections, refunds and security review.

## AI assistant
Set `GEMINI_API_KEY` in `server/.env` to enable AI recommendations. Default `GEMINI_MODEL=gemini-2.5-flash`. API usage may have quotas or charges. The API key stays on the backend.

## Existing data
This ZIP contains **source code only**, not your database. It does not delete or replace existing MongoDB data. Copying the old `.env` ensures it connects to the same database. Product and review records remain in MongoDB.

## Known limitations
Order tracking reflects statuses manually set by the admin, not real courier tracking. Analytics summarize stored orders, not bank-settled revenue. Coupons are basic promotions. No email/SMS push notifications. External payment and Gemini services require keys and network access; they cannot work offline.


## ShopKart 4.0 feature notes and limitations
- Product comparison compares current catalogue fields (price, category and stock); it is not a full technical-specification comparison engine.
- Recommendations are rule-based using recently viewed product categories and order history, not a trained machine-learning model.
- PIN delivery checker is a demo estimate and must not be treated as confirmed serviceability or courier tracking.
- Loyalty redemption is a demo points balance; it is not a cash wallet or an automatic checkout payment method.
- Return status updates are administrative workflow only. Actual refunds must be processed separately in the payment provider.
- Flash sale prices are applied server-side for new demo/Razorpay orders while the flash sale is active.
- Notifications are in-app only. There are no email, SMS or push notifications.
- Razorpay and Gemini features require internet access and valid credentials. Use Razorpay test keys only for a college demo.
