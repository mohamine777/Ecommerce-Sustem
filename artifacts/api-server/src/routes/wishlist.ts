import { Router } from "express";
import { db, wishlistTable, productsTable, categoriesTable, reviewsTable } from "@workspace/db";
import { eq, and, sql, ne } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();

router.get("/wishlist", requireAuth, async (req, res): Promise<void> => {
  const rows = await db
    .select({
      wish: wishlistTable,
      product: productsTable,
      categoryName: categoriesTable.name,
      avgRating: sql<string>`coalesce(avg(${reviewsTable.rating})::text, null)`,
      reviewCount: sql<string>`count(distinct ${reviewsTable.id})`,
    })
    .from(wishlistTable)
    .innerJoin(productsTable, eq(wishlistTable.productId, productsTable.id))
    .leftJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
    .leftJoin(reviewsTable, eq(reviewsTable.productId, productsTable.id))
    .where(and(eq(wishlistTable.userId, req.user!.id), ne(productsTable.isDeleted, true)))
    .groupBy(wishlistTable.id, productsTable.id, categoriesTable.name);

  res.json(rows.map(r => ({
    id: r.wish.id,
    productId: r.wish.productId,
    product: {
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
    },
    addedAt: r.wish.addedAt,
  })));
});

router.post("/wishlist", requireAuth, async (req, res): Promise<void> => {
  const { productId } = req.body ?? {};
  if (!productId) { res.status(400).json({ error: "productId required" }); return; }

  const [existing] = await db.select().from(wishlistTable)
    .where(and(eq(wishlistTable.userId, req.user!.id), eq(wishlistTable.productId, productId)));

  if (!existing) {
    await db.insert(wishlistTable).values({ userId: req.user!.id, productId });
  }
  res.json({ message: "Added to wishlist" });
});

router.delete("/wishlist/:productId", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.productId) ? req.params.productId[0] : req.params.productId;
  const productId = parseInt(raw, 10);
  await db.delete(wishlistTable)
    .where(and(eq(wishlistTable.userId, req.user!.id), eq(wishlistTable.productId, productId)));
  res.json({ message: "Removed from wishlist" });
});

export default router;
