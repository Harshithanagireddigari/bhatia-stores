import dotenv from "dotenv";
import pg from "pg";

dotenv.config({ path: ".env.local" });
dotenv.config();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const INDEX_STATEMENTS = [
  "CREATE INDEX IF NOT EXISTS idx_products_category ON products (category);",
  "CREATE INDEX IF NOT EXISTS idx_products_sort_created ON products (sort_order, created_at);",
  "CREATE INDEX IF NOT EXISTS idx_products_featured ON products (is_featured);",
  "CREATE INDEX IF NOT EXISTS idx_orders_user_created ON orders (user_id, created_at DESC);",
  "CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status);",
  "CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items (order_id);",
  "CREATE INDEX IF NOT EXISTS idx_sessions_user_expires ON sessions (user_id, expires_at);",
  "CREATE INDEX IF NOT EXISTS idx_reviews_product_id ON reviews (product_id);",
  "CREATE INDEX IF NOT EXISTS idx_coupons_active ON coupons (is_active);",
  "CREATE INDEX IF NOT EXISTS idx_categories_visible_shop ON categories (is_visible, display_in_shop, sort_order);",
  "CREATE INDEX IF NOT EXISTS idx_hero_slides_active_sort ON hero_slides (is_active, sort_order);",
  "CREATE INDEX IF NOT EXISTS idx_delivery_assignments_order ON delivery_assignments (order_id);",
  "CREATE INDEX IF NOT EXISTS idx_delivery_assignments_agent ON delivery_assignments (agent_id);",
];

async function run() {
  const url = new URL(connectionString);
  if (["prefer", "require", "verify-ca"].includes(url.searchParams.get("sslmode") ?? "")) {
    url.searchParams.set("sslmode", "verify-full");
  }
  const pool = new pg.Pool({ connectionString: url.toString() });
  try {
    for (const stmt of INDEX_STATEMENTS) {
      await pool.query(stmt);
    }
    console.log(`Verified/created ${INDEX_STATEMENTS.length} database performance indexes.`);
  } finally {
    await pool.end();
  }
}

run().catch((err) => {
  console.error("Database index creation failed:", err);
  process.exit(1);
});
