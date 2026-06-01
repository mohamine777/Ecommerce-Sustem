import { Router } from "express";
import { db, productsTable, categoriesTable, reviewsTable } from "@workspace/db";
import { eq, desc, sql, ne } from "drizzle-orm";
import { requireAdmin } from "../../middlewares/auth";

const router = Router();

router.get("/admin/products", requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      product: productsTable,
      categoryName: categoriesTable.name,
      avgRating: sql<string>`coalesce(avg(${reviewsTable.rating})::text, null)`,
      reviewCount: sql<string>`count(distinct ${reviewsTable.id})`,
    })
    .from(productsTable)
    .leftJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
    .leftJoin(reviewsTable, eq(reviewsTable.productId, productsTable.id))
    .where(ne(productsTable.isDeleted, true))
    .groupBy(productsTable.id, categoriesTable.name)
    .orderBy(desc(productsTable.createdAt));

  res.json(rows.map(r => ({
    id: r.product.id,
    name: r.product.name,
    description: r.product.description ?? null,
    price: parseFloat(r.product.price as unknown as string),
    originalPrice: r.product.originalPrice ? parseFloat(r.product.originalPrice as unknown as string) : null,
    stock: r.product.stock,
    imageUrl: r.product.imageUrl ?? null,
    categoryId: r.product.categoryId ?? null,
    categoryName: r.categoryName ?? null,
    isFeatured: r.product.isFeatured,
    avgRating: r.avgRating ? parseFloat(r.avgRating) : null,
    reviewCount: parseInt(r.reviewCount, 10),
    createdAt: r.product.createdAt,
  })));
});

router.post("/admin/products", requireAdmin, async (req, res): Promise<void> => {
  const { name, description, price, originalPrice, stock, imageUrl, categoryId, isFeatured } = req.body ?? {};
  if (!name || price == null || stock == null) {
    res.status(400).json({ error: "name, price, stock required" }); return;
  }
  const [product] = await db.insert(productsTable).values({
    name,
    description: description ?? null,
    price,
    originalPrice: originalPrice ?? null,
    stock,
    imageUrl: imageUrl ?? null,
    categoryId: categoryId ?? null,
    isFeatured: isFeatured ?? false,
  }).returning();

  res.status(201).json({
    id: product.id,
    name: product.name,
    description: product.description ?? null,
    price: parseFloat(product.price as unknown as string),
    originalPrice: product.originalPrice ? parseFloat(product.originalPrice as unknown as string) : null,
    stock: product.stock,
    imageUrl: product.imageUrl ?? null,
    categoryId: product.categoryId ?? null,
    categoryName: null,
    isFeatured: product.isFeatured,
    avgRating: null,
    reviewCount: 0,
    createdAt: product.createdAt,
  });
});

router.patch("/admin/products/:id", requireAdmin, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  const updates: Record<string, unknown> = {};
  const { name, description, price, originalPrice, stock, imageUrl, categoryId, isFeatured } = req.body ?? {};
  if (name != null) updates.name = name;
  if (description !== undefined) updates.description = description;
  if (price != null) updates.price = price;
  if (originalPrice !== undefined) updates.originalPrice = originalPrice;
  if (stock != null) updates.stock = stock;
  if (imageUrl !== undefined) updates.imageUrl = imageUrl;
  if (categoryId !== undefined) updates.categoryId = categoryId;
  if (isFeatured != null) updates.isFeatured = isFeatured;
  updates.updatedAt = new Date();

  const [product] = await db.update(productsTable).set(updates).where(eq(productsTable.id, id)).returning();
  if (!product) { res.status(404).json({ error: "Product not found" }); return; }

  res.json({
    id: product.id,
    name: product.name,
    description: product.description ?? null,
    price: parseFloat(product.price as unknown as string),
    originalPrice: product.originalPrice ? parseFloat(product.originalPrice as unknown as string) : null,
    stock: product.stock,
    imageUrl: product.imageUrl ?? null,
    categoryId: product.categoryId ?? null,
    categoryName: null,
    isFeatured: product.isFeatured,
    avgRating: null,
    reviewCount: 0,
    createdAt: product.createdAt,
  });
});

router.delete("/admin/products/:id", requireAdmin, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  await db.update(productsTable).set({ isDeleted: true }).where(eq(productsTable.id, id));
  res.json({ message: "Product deleted" });
});

export default router;
