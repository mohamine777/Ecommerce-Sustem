import { Router } from "express";
import { db, ordersTable, orderItemsTable, usersTable, notificationsTable } from "@workspace/db";
import { eq, desc, sql } from "drizzle-orm";
import { requireAdmin } from "../../middlewares/auth";

const router = Router();

function formatAdminOrder(
  order: typeof ordersTable.$inferSelect,
  user: typeof usersTable.$inferSelect | null,
  items: (typeof orderItemsTable.$inferSelect)[]
) {
  return {
    id: order.id,
    userId: order.userId,
    userName: user?.fullName ?? null,
    userEmail: user?.email ?? null,
    total: parseFloat(order.total as unknown as string),
    subtotal: parseFloat(order.subtotal as unknown as string),
    discount: parseFloat(order.discount as unknown as string),
    couponCode: order.couponCode ?? null,
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    shippingAddress: order.shippingAddress ?? null,
    itemCount: items.length,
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

router.get("/admin/orders", requireAdmin, async (req, res): Promise<void> => {
  const { status } = req.query as Record<string, string>;

  let query = db
    .select({ order: ordersTable, user: usersTable })
    .from(ordersTable)
    .leftJoin(usersTable, eq(ordersTable.userId, usersTable.id))
    .orderBy(desc(ordersTable.createdAt))
    .$dynamic();

  if (status) {
    query = query.where(eq(ordersTable.status, status as typeof ordersTable.$inferSelect["status"]));
  }

  const rows = await query;

  const result = await Promise.all(rows.map(async r => {
    const items = await db.select().from(orderItemsTable).where(eq(orderItemsTable.orderId, r.order.id));
    return formatAdminOrder(r.order, r.user, items);
  }));

  res.json(result);
});

router.patch("/admin/orders/:id", requireAdmin, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { status, paymentStatus } = req.body ?? {};

  const [existing] = await db.select().from(ordersTable).where(eq(ordersTable.id, id));
  if (!existing) { res.status(404).json({ error: "Order not found" }); return; }

  const updates: Record<string, unknown> = {};
  if (status) updates.status = status;
  if (paymentStatus) updates.paymentStatus = paymentStatus;

  const [order] = await db.update(ordersTable).set(updates).where(eq(ordersTable.id, id)).returning();

  if (status && status !== existing.status) {
    await db.insert(notificationsTable).values({
      userId: order.userId,
      role: "user",
      message: `Your order #${order.id} status has been updated to ${status}`,
    });
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, order.userId));
  const items = await db.select().from(orderItemsTable).where(eq(orderItemsTable.orderId, id));
  res.json(formatAdminOrder(order, user, items));
});

export default router;
