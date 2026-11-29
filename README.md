# GILTEXWEARS — Premium Streetwear Store

**Dress Bold. Live Premium.**

GILTEXWEARS is a fashion retail storefront for premium streetwear and elevated everyday clothing in Ibadan, Nigeria. The planned commerce experience covers baggy denim, cargo trousers, polos, heavyweight tees, coordinated sets, jackets, slides and sneakers, with pickup and delivery options.

## Product vision

A complete, mobile-first online store with a real commerce backend—not a catalogue mockup. The customer storefront and private business workspace are separate products with separate access controls.

### Customer storefront
- Browse collections and product categories.
- View product photography, descriptions, available sizes, variants, prices and stock status.
- Add, update and remove cart items.
- Submit orders through a server-validated checkout.
- Select pickup or delivery and provide delivery details.
- Choose configured payment methods and submit transfer evidence for manual verification.
- View order confirmation and track order status.
- Contact the team through in-store live chat.

### Private GILTEXWEARS Control Centre
- Secure, private sign-in; never linked from public storefront navigation.
- Product catalogue, image, variant, size, price and inventory management.
- Order review, fulfilment, pickup/delivery and status management.
- Manual payment verification and payment records.
- Live-chat inbox and conversation management.
- Promotions, store settings, staff permissions and audit history.

## Technology

- Next.js App Router
- React and TypeScript
- PostgreSQL for persistent commerce data
- Server-side validation and protected application routes
- Render deployment connected to GitHub

## Important launch status

The initial deployment is a storefront foundation only. It is **not yet a production-ready commerce system**. The current sample catalogue and prices are illustrative and must not be treated as verified inventory or owner-approved prices. Live checkout, persistent orders, live chat, secure Control Centre authentication, payment verification, real product photography and production testing must be completed before accepting customer orders.

No public support email is configured. Customer support is intended to be in-store live chat.

## Local development

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` and configure the required environment variables when the backend services are provisioned.

## Deployment

The `main` branch is connected to the Render web service. Commits trigger automatic deployment.
