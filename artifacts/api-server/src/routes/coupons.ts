import { Router } from "express";
import { db, couponsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.post("/coupons/validate", async (req, res): Promise<void> => {
  const { code } = req.body ?? {};
  if (!code) { res.status(400).json({ error: "code required" }); return; }

  const [coupon] = await db.select().from(couponsTable).where(eq(couponsTable.code, code.toUpperCase()));
  if (!coupon || !coupon.isActive) { res.status(400).json({ error: "Invalid coupon" }); return; }
  if (coupon.usedCount >= coupon.maxUses) { res.status(400).json({ error: "Coupon exhausted" }); return; }
  if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
    res.status(400).json({ error: "Coupon expired" }); return;
  }
  res.json({ code: coupon.code, discountPercent: coupon.discountPercent });
});

export default router;
