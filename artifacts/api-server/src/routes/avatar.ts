import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();
const storage = multer.memoryStorage();
const upload = multer({ storage });

router.post("/user/avatar", requireAuth, upload.single("file"), async (req, res): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "No file provided" });
      return;
    }

    const ext = path.extname(req.file.originalname) || ".jpg";
    const filename = `${crypto.randomUUID()}${ext}`;
    const avatarsDir = path.join(process.cwd(), "public/uploads/avatars");

    fs.mkdirSync(avatarsDir, { recursive: true });
    fs.writeFileSync(path.join(avatarsDir, filename), req.file.buffer);

    const relativeUrl = `/uploads/avatars/${filename}`;

    // Update user's profilePhoto in the database using drizzle
    await db.update(usersTable)
      .set({ profilePhoto: relativeUrl })
      .where(eq(usersTable.id, req.user!.id));

    res.json({ url: relativeUrl });
  } catch (error) {
    console.error("Avatar upload error:", error);
    res.status(500).json({ error: "Avatar upload failed: " + (error instanceof Error ? error.message : String(error)) });
  }
});

export default router;
