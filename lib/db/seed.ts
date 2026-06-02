/**
 * Seed script for local development.
 * Creates admin user, demo customer, categories, products, and coupons.
 *
 * Run from workspace root:
 *   node --env-file=.env lib/db/node_modules/.bin/tsx lib/db/seed.ts
 * Or via npm script after adding it to lib/db/package.json.
 */
import pg from "pg";
import bcrypt from "bcryptjs";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const { Pool } = pg;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load root .env
const envPath = path.join(__dirname, "../../.env");
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, "utf-8");
  envContent.split(/\r?\n/).forEach((line) => {
    const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
    if (match) {
      const key = match[1];
      let val = match[2] || "";
      if (val.startsWith('"') && val.endsWith('"')) val = val.slice(1, -1);
      if (val.startsWith("'") && val.endsWith("'")) val = val.slice(1, -1);
      process.env[key] = val;
    }
  });
}

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Create a .env file at the project root.");
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function seed() {
  const client = await pool.connect();
  try {
    console.log("🌱 Starting seed...");

    // ----- Users -----
    const adminHash = await bcrypt.hash("admin123", 10);
    const customerHash = await bcrypt.hash("customer123", 10);

    await client.query(`
      INSERT INTO users (full_name, email, password_hash, role, must_change_password, is_deleted)
      VALUES
        ('Admin', 'admin@luxe.com', $1, 'admin', false, false),
        ('Demo Customer', 'customer@luxe.com', $2, 'user', false, false)
      ON CONFLICT (email) DO NOTHING
    `, [adminHash, customerHash]);
    console.log("✅ Users seeded");

    // ----- Categories -----
    const categories = [
      ["Watches", "Luxury timepieces", null],
      ["Jewelry", "Fine jewelry collection", null],
      ["Bags", "Designer bags and accessories", null],
      ["Fragrances", "Exclusive perfumes and colognes", null],
      ["Accessories", "Premium accessories", null],
    ];
    for (const [name, description, imageUrl] of categories) {
      await client.query(`
        INSERT INTO categories (name, description, image_url)
        VALUES ($1, $2, $3)
        ON CONFLICT (name) DO NOTHING
      `, [name, description, imageUrl]);
    }
    console.log("✅ Categories seeded");

    // ----- Products (fetch category IDs first) -----
    const { rows: cats } = await client.query("SELECT id, name FROM categories");
    const catMap: Record<string, number> = {};
    for (const c of cats) catMap[c.name] = c.id;

    const products = [
      ["Royal Oak Chronograph", "Iconic octagonal bezel sports watch", "12999.99", "15999.99", 5, catMap["Watches"], true],
      ["Submariner Date", "Classic diver's watch with ceramic bezel", "9500.00", null, 8, catMap["Watches"], true],
      ["Datejust 41", "Timeless elegance in stainless steel", "8750.00", null, 12, catMap["Watches"], false],
      ["Diamond Tennis Bracelet", "18k gold with 5ct total diamond weight", "4200.00", "5500.00", 3, catMap["Jewelry"], true],
      ["Pearl Strand Necklace", "Akoya pearl necklace with gold clasp", "1800.00", null, 7, catMap["Jewelry"], false],
      ["Emerald Ring", "Platinum setting with Colombian emerald", "6500.00", "7200.00", 2, catMap["Jewelry"], true],
      ["Birkin 30", "Togo leather iconic handbag", "18000.00", null, 1, catMap["Bags"], true],
      ["Classic Flap", "Quilted lambskin with gold hardware", "8500.00", "9200.00", 4, catMap["Bags"], false],
      ["Neverfull MM", "Monogram canvas everyday tote", "1900.00", null, 10, catMap["Bags"], false],
      ["No. 5 Eau de Parfum", "The timeless floral fragrance", "280.00", null, 25, catMap["Fragrances"], true],
      ["Bleu de Chanel", "Woody aromatic masculine scent", "195.00", "220.00", 18, catMap["Fragrances"], false],
      ["Oud Wood", "Rare oud wood with rich amber", "420.00", null, 9, catMap["Fragrances"], true],
      ["Silk Scarf", "100% silk with hand-rolled edges", "650.00", "800.00", 15, catMap["Accessories"], false],
    ];

    for (const [name, description, price, originalPrice, stock, categoryId, isFeatured] of products) {
      await client.query(`
        INSERT INTO products (name, description, price, original_price, stock, category_id, is_featured, is_deleted)
        VALUES ($1, $2, $3, $4, $5, $6, $7, false)
        ON CONFLICT DO NOTHING
      `, [name, description, price, originalPrice ?? null, stock, categoryId ?? null, isFeatured]);
    }
    console.log("✅ Products seeded");

    // ----- Coupons -----
    const coupons = [
      ["LUXE10", 10, 100],
      ["LUXE20", 20, 50],
      ["WELCOME", 15, 200],
    ];
    for (const [code, discountPercent, maxUses] of coupons) {
      await client.query(`
        INSERT INTO coupons (code, discount_percent, max_uses, used_count, is_active)
        VALUES ($1, $2, $3, 0, true)
        ON CONFLICT (code) DO NOTHING
      `, [code, discountPercent, maxUses]);
    }
    console.log("✅ Coupons seeded");

    console.log("\n🎉 Seed complete!");
    console.log("   Admin:    admin@luxe.com / admin123");
    console.log("   Customer: customer@luxe.com / customer123");
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((err) => {
  console.error("❌ Seed failed:", err.message);
  process.exit(1);
});
