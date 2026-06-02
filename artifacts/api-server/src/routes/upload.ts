import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { requireAdmin } from "../middlewares/auth";

const router = Router();
const storage = multer.memoryStorage();
const upload = multer({ storage });

router.post("/admin/upload", requireAdmin, upload.single("file"), async (req, res): Promise<void> => {
  console.log("Upload route hit");
  try {
    console.log("File received:", req.file);
    if (!req.file) {
      res.status(400).json({ error: "No file provided" });
      return;
    }

    const ext = path.extname(req.file.originalname) || ".jpg";
    const filename = `${crypto.randomUUID()}${ext}`;
    const uploadsDir = path.join(process.cwd(), "public/uploads");

    fs.mkdirSync(uploadsDir, { recursive: true });
    fs.writeFileSync(path.join(uploadsDir, filename), req.file.buffer);

    const fileUrl = `/uploads/${filename}`;
    console.log("Saved file URL:", fileUrl);
    res.json({ url: fileUrl });
  } catch (error) {
    console.error("Upload error:", error);
    res.status(500).json({
      error: "Image upload failed on the server: " + (error instanceof Error ? error.message : String(error))
    });
  }
});

export default router;
