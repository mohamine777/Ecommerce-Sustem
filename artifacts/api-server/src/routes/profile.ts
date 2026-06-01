import { Router } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();

function userResponse(user: typeof usersTable.$inferSelect) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    profilePhoto: user.profilePhoto ?? null,
    mustChangePassword: user.mustChangePassword,
    createdAt: user.createdAt,
  };
}

router.get("/profile", requireAuth, async (req, res): Promise<void> => {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.id));
  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  res.json(userResponse(user));
});

router.patch("/profile", requireAuth, async (req, res): Promise<void> => {
  const { fullName, profilePhoto } = req.body ?? {};
  const updates: Record<string, unknown> = {};
  if (fullName != null) updates.fullName = fullName;
  if (profilePhoto !== undefined) updates.profilePhoto = profilePhoto;
  const [user] = await db.update(usersTable).set(updates).where(eq(usersTable.id, req.user!.id)).returning();
  res.json(userResponse(user));
});

export default router;
