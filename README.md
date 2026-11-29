# GILTEXWEARS — Premium Fashion & Streetwear Store

**DRESS BOLD. LIVE PREMIUM.**

GILTEXWEARS is a mobile-first fashion commerce platform for Ibadan, Nigeria, bringing clothing, streetwear, coordinated sets, footwear, bags and accessories into one polished shopping experience.

## What the platform includes

- Responsive storefront with editorial fashion imagery and category discovery.
- Product catalogue backed by PostgreSQL, with real product photos, descriptions, prices, variants and stock managed by the store.
- Dedicated private GILTEXWEARS Control Centre for product uploads, image galleries, size/stock management, orders, store settings and customer live chat.
- Shopping bag and server-validated order checkout.
- Pickup and delivery order details, order tracking and payment-reference submission for manual verification.
- Customer support through in-store Live Chat.
- Render deployment connected to the GitHub main branch.

## Catalogue imagery and inventory integrity

The storefront includes editorial category imagery to make the fashion range easy to explore before the owner uploads the actual catalogue. These images are visual inspiration only; they are not represented as specific purchasable products, available stock, verified sizes or prices. Only products created and published in the Control Centre are eligible to appear as live catalogue items and enter checkout.

## Technology

- Next.js App Router, React and TypeScript
- PostgreSQL
- Server-side API routes and validation
- Render web service with GitHub auto-deploy

## Run locally

    npm install
    npm run dev

Configure the required environment variables using .env.example before connecting to the database or enabling private management and checkout features.

## Live service

https://giltexwears-store.onrender.com

Private business workspace: https://giltexwears-store.onrender.com/control-centre

## Production readiness

The service is deployed, but a live deployment alone does not establish that every payment, order, authentication or customer journey is fully production-verified. Configure owner credentials, upload actual product photography and inventory, configure payment settings, and complete end-to-end checkout and security testing before announcing full commercial readiness.
