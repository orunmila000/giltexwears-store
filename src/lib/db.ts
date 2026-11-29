import { Pool } from "pg";

declare global { var giltexPool: Pool | undefined; var giltexSchemaReady: Promise<void> | undefined; }
export const db = global.giltexPool ?? new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes("render.com") ? { rejectUnauthorized: false } : undefined,
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000
});
if (process.env.NODE_ENV !== "production") global.giltexPool = db;

export async function ensureSchema() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not configured");
  if (!global.giltexSchemaReady) {
    global.giltexSchemaReady = (async () => {
      await db.query(`
        CREATE TABLE IF NOT EXISTS products (
          id BIGSERIAL PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
          category TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', price_kobo BIGINT NOT NULL CHECK(price_kobo >= 0),
          image_url TEXT, active BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS product_images (
          id BIGSERIAL PRIMARY KEY, product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
          content_type TEXT NOT NULL, image_data BYTEA NOT NULL, alt_text TEXT NOT NULL DEFAULT '',
          sort_order INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS product_images_product_idx ON product_images(product_id,sort_order,id);
        CREATE TABLE IF NOT EXISTS product_variants (
          id BIGSERIAL PRIMARY KEY, product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
          size TEXT NOT NULL, sku TEXT UNIQUE, stock INTEGER NOT NULL DEFAULT 0 CHECK(stock >= 0),
          UNIQUE(product_id,size)
        );
        CREATE TABLE IF NOT EXISTS customers (
          id BIGSERIAL PRIMARY KEY, full_name TEXT NOT NULL, phone TEXT NOT NULL, email TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS orders (
          id BIGSERIAL PRIMARY KEY, order_number TEXT UNIQUE NOT NULL, customer_id BIGINT REFERENCES customers(id),
          status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','processing','ready_for_pickup','out_for_delivery','completed','cancelled')),
          payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK(payment_status IN ('unpaid','submitted','verified','rejected')),
          fulfillment TEXT NOT NULL CHECK(fulfillment IN ('pickup','delivery')), delivery_address TEXT,
          subtotal_kobo BIGINT NOT NULL, delivery_fee_kobo BIGINT NOT NULL DEFAULT 0, total_kobo BIGINT NOT NULL,
          customer_note TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS order_items (
          id BIGSERIAL PRIMARY KEY, order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
          product_id BIGINT NOT NULL REFERENCES products(id), variant_id BIGINT REFERENCES product_variants(id),
          product_name TEXT NOT NULL, size TEXT, quantity INTEGER NOT NULL CHECK(quantity > 0),
          unit_price_kobo BIGINT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS payment_records (
          id BIGSERIAL PRIMARY KEY, order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
          method TEXT NOT NULL, reference TEXT, proof_url TEXT, proof_data BYTEA, proof_content_type TEXT, proof_filename TEXT,
          status TEXT NOT NULL DEFAULT 'submitted', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), verified_at TIMESTAMPTZ
        );
        ALTER TABLE payment_records ADD COLUMN IF NOT EXISTS proof_data BYTEA;
        ALTER TABLE payment_records ADD COLUMN IF NOT EXISTS proof_content_type TEXT;
        ALTER TABLE payment_records ADD COLUMN IF NOT EXISTS proof_filename TEXT;
        CREATE TABLE IF NOT EXISTS chat_threads (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(), visitor_token TEXT NOT NULL UNIQUE,
          customer_name TEXT, order_number TEXT, status TEXT NOT NULL DEFAULT 'open',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS chat_messages (
          id BIGSERIAL PRIMARY KEY, thread_id UUID NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
          sender TEXT NOT NULL CHECK(sender IN ('customer','staff')), body TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS control_users (
          id BIGSERIAL PRIMARY KEY, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
          active BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS control_sessions (
          token_hash TEXT PRIMARY KEY, user_id BIGINT NOT NULL REFERENCES control_users(id) ON DELETE CASCADE,
          expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS control_login_attempts (\n          attempt_key TEXT PRIMARY KEY, attempts INTEGER NOT NULL DEFAULT 0,\n          window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), locked_until TIMESTAMPTZ\n        );\n        CREATE INDEX IF NOT EXISTS control_login_attempts_window_idx ON control_login_attempts(window_started_at);\n        CREATE TABLE IF NOT EXISTS store_settings (key TEXT PRIMARY KEY, value JSONB NOT NULL DEFAULT '{}'::jsonb);
        CREATE INDEX IF NOT EXISTS orders_created_idx ON orders(created_at DESC);
        CREATE INDEX IF NOT EXISTS chat_messages_thread_idx ON chat_messages(thread_id,id);
      `);
    })().catch((error) => { global.giltexSchemaReady = undefined; throw error; });
  }
  await global.giltexSchemaReady;
}
