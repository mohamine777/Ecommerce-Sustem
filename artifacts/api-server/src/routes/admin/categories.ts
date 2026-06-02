import { Router } from "express";
import { db, categoriesTable, productsTable } from "@workspace/db";
import { eq, asc, sql, ne } from "drizzle-orm";
import { requireAdmin } from "../../middlewares/auth";

const router = Router();

router.get("/admin/categories", requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      cat: categoriesTable,
      productCount: sql<string>`count(case when ${ne(productsTable.isDeleted, true)} then 1 end)`,
    })
    .from(categoriesTable)
    .leftJoin(productsTable, eq(productsTable.categoryId, categoriesTable.id))
    .groupBy(categoriesTable.id)
    .orderBy(asc(categoriesTable.name));

  res.json(rows.map(r => {
    console.log("imageUrl from DB:", r.cat.imageUrl);
    return {
      id: r.cat.id,
      name: r.cat.name,
      description: r.cat.description ?? null,
      imageUrl: r.cat.imageUrl ?? null,
      productCount: parseInt(r.productCount, 10),
      createdAt: r.cat.createdAt,
    };
  }));
});

router.post("/admin/categories", requireAdmin, async (req, res): Promise<void> => {
  const { name, description, imageUrl } = req.body ?? {};
  if (!name) { res.status(400).json({ error: "name required" }); return; }
  const [cat] = await db.insert(categoriesTable).values({ name, description: description ?? null, imageUrl: imageUrl ?? null }).returning();
  res.status(201).json({ id: cat.id, name: cat.name, description: cat.description ?? null, imageUrl: cat.imageUrl ?? null, createdAt: cat.createdAt });
});

router.patch("/admin/categories/:id", requireAdmin, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const updates: Record<string, unknown> = {};
  const { name, description, imageUrl } = req.body ?? {};
  if (name != null) updates.name = name;
  if (description !== undefined) updates.description = description;
  if (imageUrl !== undefined) updates.imageUrl = imageUrl;
  const [cat] = await db.update(categoriesTable).set(updates).where(eq(categoriesTable.id, id)).returning();
  if (!cat) { res.status(404).json({ error: "Category not found" }); return; }
  res.json({ id: cat.id, name: cat.name, description: cat.description ?? null, imageUrl: cat.imageUrl ?? null, createdAt: cat.createdAt });
});

router.delete("/admin/categories/:id", requireAdmin, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  await db.delete(categoriesTable).where(eq(categoriesTable.id, id));
  res.json({ message: "Category deleted" });
});

export default router;
