import { Router } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable, ordersTable } from "@workspace/db";
import { eq, ne, desc, sql } from "drizzle-orm";
import { requireAdmin } from "../../middlewares/auth";

const router = Router();

router.get("/admin/users", requireAdmin, async (_req, res): Promise<void> => {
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
    .orderBy(desc(usersTable.createdAt));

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

router.post("/admin/users", requireAdmin, async (req, res): Promise<void> => {
  const { fullName, email, role } = req.body ?? {};
  if (!fullName || !email || !role) { res.status(400).json({ error: "fullName, email, role required" }); return; }

  const [existing] = await db.select().from(usersTable).where(eq(usersTable.email, email));
  if (existing) { res.status(400).json({ error: "Email already in use" }); return; }

  const generatedPassword = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
  const passwordHash = await bcrypt.hash(generatedPassword, 10);

  const [user] = await db.insert(usersTable).values({
    fullName, email, passwordHash, role, mustChangePassword: true
  }).returning();

  res.status(201).json({
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      orderCount: 0,
      totalSpent: 0,
      createdAt: user.createdAt,
    },
    generatedPassword,
  });
});

router.delete("/admin/users/:id", requireAdmin, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  await db.update(usersTable).set({ isDeleted: true }).where(eq(usersTable.id, id));
  res.json({ message: "User deleted" });
});

export default router;
