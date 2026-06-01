import { Router } from "express";
import { db, cartTable, productsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();

async function getCartResponse(userId: number) {
  const rows = await db
    .select({ cart: cartTable, product: productsTable })
    .from(cartTable)
    .innerJoin(productsTable, eq(cartTable.productId, productsTable.id))
    .where(eq(cartTable.userId, userId));

  const items = rows.map(r => ({
    id: r.cart.id,
    productId: r.cart.productId,
    name: r.product.name,
    price: parseFloat(r.product.price as unknown as string),
    originalPrice: r.product.originalPrice ? parseFloat(r.product.originalPrice as unknown as string) : null,
    imageUrl: r.product.imageUrl ?? null,
    quantity: r.cart.quantity,
    stock: r.product.stock,
  }));

  const total = items.reduce((acc, i) => acc + i.price * i.quantity, 0);
  return { items, total, itemCount: items.reduce((acc, i) => acc + i.quantity, 0) };
}

router.get("/cart", requireAuth, async (req, res): Promise<void> => {
  res.json(await getCartResponse(req.user!.id));
});

router.post("/cart", requireAuth, async (req, res): Promise<void> => {
  const { productId, quantity = 1 } = req.body ?? {};
  if (!productId) { res.status(400).json({ error: "productId required" }); return; }

  const [existing] = await db.select().from(cartTable)
    .where(and(eq(cartTable.userId, req.user!.id), eq(cartTable.productId, productId)));

  if (existing) {
    await db.update(cartTable).set({ quantity: existing.quantity + quantity })
      .where(eq(cartTable.id, existing.id));
  } else {
    await db.insert(cartTable).values({ userId: req.user!.id, productId, quantity });
  }

  res.json(await getCartResponse(req.user!.id));
});

router.patch("/cart/:itemId", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.itemId) ? req.params.itemId[0] : req.params.itemId;
  const itemId = parseInt(raw, 10);
  const { quantity } = req.body ?? {};
  if (!quantity || quantity < 1) { res.status(400).json({ error: "Invalid quantity" }); return; }

  const [item] = await db.select().from(cartTable)
    .where(and(eq(cartTable.id, itemId), eq(cartTable.userId, req.user!.id)));
  if (!item) { res.status(404).json({ error: "Cart item not found" }); return; }

  await db.update(cartTable).set({ quantity }).where(eq(cartTable.id, itemId));
  res.json(await getCartResponse(req.user!.id));
});

router.delete("/cart/:itemId", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.itemId) ? req.params.itemId[0] : req.params.itemId;
  const itemId = parseInt(raw, 10);

  await db.delete(cartTable)
    .where(and(eq(cartTable.id, itemId), eq(cartTable.userId, req.user!.id)));
  res.json(await getCartResponse(req.user!.id));
});

router.delete("/cart", requireAuth, async (req, res): Promise<void> => {
  await db.delete(cartTable).where(eq(cartTable.userId, req.user!.id));
  res.json({ message: "Cart cleared" });
});

export default router;
