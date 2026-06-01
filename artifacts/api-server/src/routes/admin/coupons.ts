import { Router } from "express";
import { db, couponsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { requireAdmin } from "../../middlewares/auth";

const router = Router();

function fmt(c: typeof couponsTable.$inferSelect) {
  return {
    id: c.id,
    code: c.code,
    discountPercent: c.discountPercent,
    maxUses: c.maxUses,
    usedCount: c.usedCount,
    expiresAt: c.expiresAt ?? null,
    isActive: c.isActive,
    createdAt: c.createdAt,
  };
}

router.get("/admin/coupons", requireAdmin, async (_req, res): Promise<void> => {
  const coupons = await db.select().from(couponsTable).orderBy(desc(couponsTable.createdAt));
  res.json(coupons.map(fmt));
});

router.post("/admin/coupons", requireAdmin, async (req, res): Promise<void> => {
  const { code, discountPercent, maxUses = 100, expiresAt, isActive = true } = req.body ?? {};
  if (!code || discountPercent == null) { res.status(400).json({ error: "code and discountPercent required" }); return; }
  const [coupon] = await db.insert(couponsTable).values({
    code: code.toUpperCase(),
    discountPercent,
    maxUses,
    expiresAt: expiresAt ? new Date(expiresAt) : null,
    isActive,
  }).returning();
  res.status(201).json(fmt(coupon));
});

router.patch("/admin/coupons/:id", requireAdmin, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { discountPercent, maxUses, expiresAt, isActive } = req.body ?? {};
  const updates: Record<string, unknown> = {};
  if (discountPercent != null) updates.discountPercent = discountPercent;
  if (maxUses != null) updates.maxUses = maxUses;
  if (expiresAt !== undefined) updates.expiresAt = expiresAt ? new Date(expiresAt) : null;
  if (isActive != null) updates.isActive = isActive;
  const [coupon] = await db.update(couponsTable).set(updates).where(eq(couponsTable.id, id)).returning();
  if (!coupon) { res.status(404).json({ error: "Coupon not found" }); return; }
  res.json(fmt(coupon));
});

router.delete("/admin/coupons/:id", requireAdmin, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  await db.delete(couponsTable).where(eq(couponsTable.id, id));
  res.json({ message: "Coupon deleted" });
});

export default router;
