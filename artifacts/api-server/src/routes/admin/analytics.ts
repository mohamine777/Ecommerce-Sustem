import { Router } from "express";
import { db, productsTable, usersTable, ordersTable, orderItemsTable, categoriesTable } from "@workspace/db";
import { eq, ne, desc, sql } from "drizzle-orm";
import { requireAdmin } from "../../middlewares/auth";

const router = Router();

router.get("/admin/analytics/stats", requireAdmin, async (_req, res): Promise<void> => {
  const [products] = await db.select({ count: sql<string>`count(*)` }).from(productsTable).where(ne(productsTable.isDeleted, true));
  const [users] = await db.select({ count: sql<string>`count(*)` }).from(usersTable).where(ne(usersTable.isDeleted, true));
  const [orders] = await db.select({ count: sql<string>`count(*)` }).from(ordersTable);
  const [revenue] = await db.select({ total: sql<string>`coalesce(sum(total), 0)` }).from(ordersTable);

  res.json({
    totalProducts: parseInt(products.count, 10),
    totalUsers: parseInt(users.count, 10),
    totalOrders: parseInt(orders.count, 10),
    totalRevenue: parseFloat(revenue.total),
  });
});

router.get("/admin/analytics/monthly", requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db.execute(sql`
    SELECT 
      to_char(date_trunc('month', created_at), 'Mon YYYY') as month,
      to_char(date_trunc('month', created_at), 'YYYY-MM') as month_key,
      coalesce(sum(total), 0)::float as revenue,
      count(*) as order_count
    FROM orders
    WHERE created_at >= now() - interval '6 months'
    GROUP BY date_trunc('month', created_at)
    ORDER BY date_trunc('month', created_at)
  `);

  res.json((rows as unknown as Array<{ month: string; revenue: string; order_count: string }>).map(r => ({
    month: r.month,
    revenue: parseFloat(r.revenue),
    orderCount: parseInt(r.order_count, 10),
  })));
});

router.get("/admin/analytics/top-products", requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      id: productsTable.id,
      name: productsTable.name,
      imageUrl: productsTable.imageUrl,
      totalSold: sql<string>`coalesce(sum(${orderItemsTable.quantity}), 0)`,
      revenue: sql<string>`coalesce(sum(${orderItemsTable.quantity} * ${orderItemsTable.price}), 0)`,
    })
    .from(productsTable)
    .leftJoin(orderItemsTable, eq(orderItemsTable.productId, productsTable.id))
    .groupBy(productsTable.id)
    .orderBy(desc(sql`coalesce(sum(${orderItemsTable.quantity}), 0)`))
    .limit(5);

  res.json(rows.map(r => ({
    id: r.id,
    name: r.name,
    imageUrl: r.imageUrl ?? null,
    totalSold: parseInt(r.totalSold, 10),
    revenue: parseFloat(r.revenue),
  })));
});

router.get("/admin/analytics/category-revenue", requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db.execute(sql`
    SELECT 
      coalesce(c.name, 'Uncategorized') as name,
      coalesce(sum(oi.quantity * oi.price), 0)::float as revenue
    FROM order_items oi
    JOIN products p ON p.id = oi.product_id
    LEFT JOIN categories c ON c.id = p.category_id
    GROUP BY c.name
    ORDER BY revenue DESC
  `);

  res.json((rows as unknown as Array<{ name: string; revenue: string }>).map(r => ({
    name: r.name,
    revenue: parseFloat(r.revenue),
  })));
});

router.get("/admin/analytics/recent-orders", requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db
    .select({ order: ordersTable, user: usersTable })
    .from(ordersTable)
    .leftJoin(usersTable, eq(ordersTable.userId, usersTable.id))
    .orderBy(desc(ordersTable.createdAt))
    .limit(10);

  const result = await Promise.all(rows.map(async r => {
    const items = await db.select().from(orderItemsTable).where(eq(orderItemsTable.orderId, r.order.id));
    return {
      id: r.order.id,
      userId: r.order.userId,
      userName: r.user?.fullName ?? null,
      userEmail: r.user?.email ?? null,
      total: parseFloat(r.order.total as unknown as string),
      subtotal: parseFloat(r.order.subtotal as unknown as string),
      discount: parseFloat(r.order.discount as unknown as string),
      couponCode: r.order.couponCode ?? null,
      status: r.order.status,
      paymentMethod: r.order.paymentMethod,
      paymentStatus: r.order.paymentStatus,
      shippingAddress: r.order.shippingAddress ?? null,
      itemCount: items.length,
      items: items.map(i => ({
        id: i.id,
        productId: i.productId,
        name: i.name,
        price: parseFloat(i.price as unknown as string),
        quantity: i.quantity,
        imageUrl: i.imageUrl ?? null,
      })),
      createdAt: r.order.createdAt,
    };
  }));

  res.json(result);
});

router.get("/admin/analytics/recent-users", requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      user: usersTable,
      orderCount: sql<string>`count(distinct ${ordersTable.id})`,
      totalSpent: sql<string>`coalesce(sum(${ordersTable.total}), 0)`,
    })
    .from(usersTable)
    .leftJoin(ordersTable, eq(ordersTable.userId, usersTable.id))
    .where(ne(usersTable.isDeleted, true))
    .groupBy(usersTable.id)
    .orderBy(desc(usersTable.createdAt))
    .limit(5);

  res.json(rows.map(r => ({
    id: r.user.id,
    fullName: r.user.fullName,
    email: r.user.email,
    role: r.user.role,
    orderCount: parseInt(r.orderCount, 10),
    totalSpent: parseFloat(r.totalSpent),
    createdAt: r.user.createdAt,
  })));
});

export default router;
