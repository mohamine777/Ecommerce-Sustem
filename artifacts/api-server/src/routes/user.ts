import { Router } from "express";
import { db, usersTable } from "@workspace/db";
import { eq, ne, and } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";
import { signJWT } from "../lib/jwt";

const router = Router();

router.patch("/user/profile", requireAuth, async (req, res): Promise<void> => {
  try {
    const { email, fullName } = req.body ?? {};

    // Validate email format if provided
    if (email !== undefined) {
      if (typeof email !== "string" || !email.includes("@")) {
        res.status(400).json({ error: "Invalid email format" });
        return;
      }

      // Check if new email already exists in database (excluding current user)
      const [existingUser] = await db.select()
        .from(usersTable)
        .where(and(eq(usersTable.email, email), ne(usersTable.id, req.user!.id)));
      
      if (existingUser) {
        res.status(400).json({ error: "Email is already taken" });
        return;
      }
    }

    const updates: Record<string, unknown> = {};
    if (fullName !== undefined) {
      if (typeof fullName !== "string" || fullName.trim() === "") {
        res.status(400).json({ error: "Full name cannot be empty" });
        return;
      }
      updates.fullName = fullName;
    }
    if (email !== undefined) {
      updates.email = email;
    }

    if (Object.keys(updates).length === 0) {
      // Fetch current user and return
      const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.id));
      if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      const token = signJWT({
        id: user.id,
        email: user.email,
        role: user.role,
        fullName: user.fullName,
      });

      res.json({
        token,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          avatarUrl: user.profilePhoto ?? null,
          profilePhoto: user.profilePhoto ?? null,
          role: user.role,
          mustChangePassword: user.mustChangePassword,
          createdAt: user.createdAt,
        }
      });
      return;
    }

    const [updatedUser] = await db.update(usersTable)
      .set(updates)
      .where(eq(usersTable.id, req.user!.id))
      .returning();

    const token = signJWT({
      id: updatedUser.id,
      email: updatedUser.email,
      role: updatedUser.role,
      fullName: updatedUser.fullName,
    });

    res.json({
      token,
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        fullName: updatedUser.fullName,
        avatarUrl: updatedUser.profilePhoto ?? null,
        profilePhoto: updatedUser.profilePhoto ?? null,
        role: updatedUser.role,
        mustChangePassword: updatedUser.mustChangePassword,
        createdAt: updatedUser.createdAt,
      }
    });
  } catch (error) {
    console.error("User profile update error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
