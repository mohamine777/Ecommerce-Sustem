import { Router } from "express";
import { db, reviewsTable } from "@workspace/db";
import { eq, and, desc, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();

router.get("/reviews", async (req, res): Promise<void> => {
  const productId = parseInt((req.query.productId as string) ?? "0", 10);
  if (!productId) { res.status(400).json({ error: "productId required" }); return; }

  const rows = await db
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
    .where(eq(reviewsTable.productId, productId))
    .orderBy(desc(reviewsTable.createdAt));

  res.json(rows.map(r => ({ ...r, comment: r.comment ?? null })));
});

router.post("/reviews", requireAuth, async (req, res): Promise<void> => {
  const { productId, rating, comment } = req.body ?? {};
  if (!productId || !rating) { res.status(400).json({ error: "productId and rating required" }); return; }
  if (rating < 1 || rating > 5) { res.status(400).json({ error: "Rating must be 1-5" }); return; }

  const [existing] = await db.select().from(reviewsTable)
    .where(and(eq(reviewsTable.userId, req.user!.id), eq(reviewsTable.productId, productId)));
  if (existing) { res.status(400).json({ error: "Already reviewed this product" }); return; }

  const [review] = await db.insert(reviewsTable).values({
    userId: req.user!.id, productId, rating, comment: comment ?? null
  }).returning();

  const [row] = await db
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
    .where(eq(reviewsTable.id, review.id));

  res.status(201).json({ ...row, comment: row.comment ?? null });
});

router.patch("/reviews/:id", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { rating, comment } = req.body ?? {};

  const [existing] = await db.select().from(reviewsTable)
    .where(and(eq(reviewsTable.id, id), eq(reviewsTable.userId, req.user!.id)));
  if (!existing) { res.status(404).json({ error: "Review not found" }); return; }

  const updates: Record<string, unknown> = {};
  if (rating != null) updates.rating = rating;
  if (comment !== undefined) updates.comment = comment;

  await db.update(reviewsTable).set(updates).where(eq(reviewsTable.id, id));

  const [row] = await db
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
    .where(eq(reviewsTable.id, id));

  res.json({ ...row, comment: row.comment ?? null });
});

export default router;
