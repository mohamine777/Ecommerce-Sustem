import { Router } from "express";
import { db, productsTable, categoriesTable, reviewsTable } from "@workspace/db";
import { eq, and, gte, lte, ilike, or, desc, asc, sql, isNull, ne } from "drizzle-orm";

const router = Router();

function buildProduct(row: { product: typeof productsTable.$inferSelect; categoryName: string | null; avgRating: string | null; reviewCount: string }) {
  return {
    id: row.product.id,
    name: row.product.name,
    description: row.product.description ?? null,
    price: parseFloat(row.product.price as unknown as string),
    originalPrice: row.product.originalPrice ? parseFloat(row.product.originalPrice as unknown as string) : null,
    stock: row.product.stock,
    imageUrl: row.product.imageUrl ?? null,
    categoryId: row.product.categoryId ?? null,
    categoryName: row.categoryName ?? null,
    isFeatured: row.product.isFeatured,
    avgRating: row.avgRating ? parseFloat(row.avgRating) : null,
    reviewCount: parseInt(row.reviewCount, 10),
    createdAt: row.product.createdAt,
  };
}

router.get("/products", async (req, res): Promise<void> => {
  const { search, categoryId, minPrice, maxPrice, sort, featured, page = "1", limit = "12" } = req.query as Record<string, string>;

  const pageNum = parseInt(page, 10) || 1;
  const limitNum = Math.min(parseInt(limit, 10) || 12, 100);
  const offset = (pageNum - 1) * limitNum;

  const conditions = [ne(productsTable.isDeleted, true)];
  if (search) conditions.push(or(ilike(productsTable.name, `%${search}%`), ilike(productsTable.description, `%${search}%`))!);
  if (categoryId) conditions.push(eq(productsTable.categoryId, parseInt(categoryId, 10)));
  if (minPrice) conditions.push(sql`${productsTable.price} >= ${minPrice}`);
  if (maxPrice) conditions.push(sql`${productsTable.price} <= ${maxPrice}`);
  if (featured === "true") conditions.push(eq(productsTable.isFeatured, true));

  const where = and(...conditions);

  const orderBy = (() => {
    switch (sort) {
      case "price_asc": return asc(productsTable.price);
      case "price_desc": return desc(productsTable.price);
      case "popular": return desc(sql`coalesce((select sum(quantity) from order_items where product_id = ${productsTable.id}), 0)`);
      default: return desc(productsTable.createdAt);
    }
  })();

  const [totalRow] = await db
    .select({ count: sql<string>`count(*)` })
    .from(productsTable)
    .where(where);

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
    .where(where)
    .groupBy(productsTable.id, categoriesTable.name)
    .orderBy(orderBy)
    .limit(limitNum)
    .offset(offset);

  const total = parseInt(totalRow.count, 10);
  res.json({
    products: rows.map(buildProduct),
    total,
    page: pageNum,
    totalPages: Math.ceil(total / limitNum),
  });
});

router.get("/products/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [row] = await db
    .select({
      product: productsTable,
      categoryName: categoriesTable.name,
      avgRating: sql<string>`coalesce(avg(${reviewsTable.rating})::text, null)`,
      reviewCount: sql<string>`count(distinct ${reviewsTable.id})`,
    })
    .from(productsTable)
    .leftJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
    .leftJoin(reviewsTable, eq(reviewsTable.productId, productsTable.id))
    .where(and(eq(productsTable.id, id), ne(productsTable.isDeleted, true)))
    .groupBy(productsTable.id, categoriesTable.name);

  if (!row) { res.status(404).json({ error: "Product not found" }); return; }

  const reviewRows = await db
    .select({
      id: reviewsTable.id,
      productId: reviewsTable.productId,
      userId: reviewsTable.userId,
      userName: sql<string>`(select full_name from users where id = ${reviewsTable.userId})`,
      rating: reviewsTable.rating,
      comment: reviewsTable.comment,
      createdAt: reviewsTable.createdAt,
    })
    .from(reviewsTable)
    .where(eq(reviewsTable.productId, id))
    .orderBy(desc(reviewsTable.createdAt));

  res.json({
    ...buildProduct(row),
    reviews: reviewRows.map(r => ({ ...r, comment: r.comment ?? null })),
  });
});

export default router;
