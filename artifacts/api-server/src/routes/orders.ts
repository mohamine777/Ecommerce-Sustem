import { Router } from "express";
import { db, ordersTable, orderItemsTable, cartTable, productsTable, couponsTable, notificationsTable, usersTable } from "@workspace/db";
import { eq, and, desc, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();

function formatOrder(order: typeof ordersTable.$inferSelect, items: (typeof orderItemsTable.$inferSelect)[]) {
  return {
    id: order.id,
    userId: order.userId,
    total: parseFloat(order.total as unknown as string),
    subtotal: parseFloat(order.subtotal as unknown as string),
    discount: parseFloat(order.discount as unknown as string),
    couponCode: order.couponCode ?? null,
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    shippingAddress: order.shippingAddress ?? null,
    items: items.map(i => ({
      id: i.id,
      productId: i.productId,
      name: i.name,
      price: parseFloat(i.price as unknown as string),
      quantity: i.quantity,
      imageUrl: i.imageUrl ?? null,
    })),
    createdAt: order.createdAt,
  };
}

router.get("/orders", requireAuth, async (req, res): Promise<void> => {
  const orders = await db.select().from(ordersTable)
    .where(eq(ordersTable.userId, req.user!.id))
    .orderBy(desc(ordersTable.createdAt));

  const result = await Promise.all(orders.map(async order => {
    const items = await db.select().from(orderItemsTable).where(eq(orderItemsTable.orderId, order.id));
    return formatOrder(order, items);
  }));

  res.json(result);
});

router.get("/orders/:id", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  const [order] = await db.select().from(ordersTable)
    .where(and(eq(ordersTable.id, id), eq(ordersTable.userId, req.user!.id)));
  if (!order) { res.status(404).json({ error: "Order not found" }); return; }

  const items = await db.select().from(orderItemsTable).where(eq(orderItemsTable.orderId, id));
  res.json(formatOrder(order, items));
});

router.post("/orders", requireAuth, async (req, res): Promise<void> => {
  const { shippingAddress, paymentMethod, couponCode } = req.body ?? {};
  if (!shippingAddress || !paymentMethod) {
    res.status(400).json({ error: "shippingAddress and paymentMethod required" });
    return;
  }

  const cartRows = await db
    .select({ cart: cartTable, product: productsTable })
    .from(cartTable)
    .innerJoin(productsTable, eq(cartTable.productId, productsTable.id))
    .where(eq(cartTable.userId, req.user!.id));

  if (cartRows.length === 0) { res.status(400).json({ error: "Cart is empty" }); return; }

  let discountPercent = 0;
  let usedCoupon: typeof couponsTable.$inferSelect | null = null;

  if (couponCode) {
    const [coupon] = await db.select().from(couponsTable)
      .where(eq(couponsTable.code, couponCode.toUpperCase()));
    if (coupon && coupon.isActive && coupon.usedCount < coupon.maxUses) {
      if (!coupon.expiresAt || new Date(coupon.expiresAt) >= new Date()) {
        discountPercent = coupon.discountPercent;
        usedCoupon = coupon;
      }
    }
  }

  const subtotal = cartRows.reduce((acc, r) => acc + parseFloat(r.product.price as unknown as string) * r.cart.quantity, 0);
  const discount = subtotal * (discountPercent / 100);
  const total = subtotal - discount;

  const [order] = await db.insert(ordersTable).values({
    userId: req.user!.id,
    total: sql`${total.toFixed(2)}`,
    subtotal: sql`${subtotal.toFixed(2)}`,
    discount: sql`${discount.toFixed(2)}`,
    couponCode: usedCoupon?.code ?? null,
    paymentMethod,
    shippingAddress,
  }).returning();

  for (const r of cartRows) {
    await db.insert(orderItemsTable).values({
      orderId: order.id,
      productId: r.product.id,
      name: r.product.name,
      price: r.product.price,
      quantity: r.cart.quantity,
      imageUrl: r.product.imageUrl ?? null,
    });

    const newStock = Math.max(0, r.product.stock - r.cart.quantity);
    await db.update(productsTable).set({ stock: newStock }).where(eq(productsTable.id, r.product.id));
  }

  if (usedCoupon) {
    await db.update(couponsTable)
      .set({ usedCount: usedCoupon.usedCount + 1 })
      .where(eq(couponsTable.id, usedCoupon.id));
  }

  await db.delete(cartTable).where(eq(cartTable.userId, req.user!.id));

  const adminUsers = await db.select().from(usersTable).where(eq(usersTable.role, "admin"));
  for (const admin of adminUsers) {
    await db.insert(notificationsTable).values({
      userId: admin.id,
      role: "admin",
      message: `New order #${order.id} placed for $${total.toFixed(2)}`,
    });
  }

  const items = await db.select().from(orderItemsTable).where(eq(orderItemsTable.orderId, order.id));
  res.status(201).json(formatOrder(order, items));
});

export default router;
