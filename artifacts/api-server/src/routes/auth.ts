import { Router } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { signJWT } from "../lib/jwt";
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

router.post("/auth/login", async (req, res): Promise<void> => {
  const { email, password } = req.body ?? {};
  if (!email || !password) {
    res.status(400).json({ error: "Email and password are required" });
    return;
  }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email));
  if (!user || user.isDeleted) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }
  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }
  const token = signJWT({ id: user.id, email: user.email, role: user.role, fullName: user.fullName });
  res.json({ token, user: userResponse(user) });
});

router.post("/auth/signup", async (req, res): Promise<void> => {
  const { fullName, email, password } = req.body ?? {};
  if (!fullName || !email || !password) {
    res.status(400).json({ error: "All fields required" });
    return;
  }
  if (fullName.length < 2) { res.status(400).json({ error: "Name too short" }); return; }
  if (password.length < 8) { res.status(400).json({ error: "Password must be at least 8 characters" }); return; }

  const [existing] = await db.select().from(usersTable).where(eq(usersTable.email, email));
  if (existing) { res.status(400).json({ error: "Email already in use" }); return; }

  const passwordHash = await bcrypt.hash(password, 10);
  const [user] = await db.insert(usersTable).values({ fullName, email, passwordHash, role: "user" }).returning();
  const token = signJWT({ id: user.id, email: user.email, role: user.role, fullName: user.fullName });
  res.status(201).json({ token, user: userResponse(user) });
});

router.post("/auth/change-password", requireAuth, async (req, res): Promise<void> => {
  const { newPassword, confirmPassword } = req.body ?? {};
  if (!newPassword || newPassword.length < 8) {
    res.status(400).json({ error: "Password must be at least 8 characters" });
    return;
  }
  if (newPassword !== confirmPassword) {
    res.status(400).json({ error: "Passwords do not match" });
    return;
  }
  const passwordHash = await bcrypt.hash(newPassword, 10);
  await db.update(usersTable)
    .set({ passwordHash, mustChangePassword: false })
    .where(eq(usersTable.id, req.user!.id));
  res.json({ message: "Password updated successfully" });
});

export default router;
