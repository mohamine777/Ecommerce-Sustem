import { Router } from "express";
import { requireAuth } from "../middlewares/auth";

const router = Router();

router.post("/payment/card", requireAuth, async (req, res): Promise<void> => {
  try {
    const { cardNumber, cardholderName, expiryDate, cvv } = req.body ?? {};

    if (!cardNumber || typeof cardNumber !== "string") {
      res.status(400).json({ error: "Card number is required" });
      return;
    }
    const cleanCardNumber = cardNumber.replace(/\s+/g, "");
    if (cleanCardNumber.length !== 16 || !/^\d+$/.test(cleanCardNumber)) {
      res.status(400).json({ error: "Card number must be exactly 16 digits" });
      return;
    }

    if (!cardholderName || typeof cardholderName !== "string" || cardholderName.trim() === "") {
      res.status(400).json({ error: "Cardholder name is required" });
      return;
    }

    if (!expiryDate || typeof expiryDate !== "string" || !/^\d{2}\/\d{2}$/.test(expiryDate)) {
      res.status(400).json({ error: "Expiry date must be in MM/YY format" });
      return;
    }

    const [monthStr, yearStr] = expiryDate.split("/");
    const month = parseInt(monthStr, 10);
    if (month < 1 || month > 12) {
      res.status(400).json({ error: "Expiry month must be between 01 and 12" });
      return;
    }

    if (!cvv || typeof cvv !== "string" || (cvv.length !== 3 && cvv.length !== 4) || !/^\d+$/.test(cvv)) {
      res.status(400).json({ error: "CVV must be 3 or 4 digits" });
      return;
    }

    // Simulate payment
    res.json({ success: true, message: "Payment processed successfully" });
  } catch (error) {
    console.error("Payment error:", error);
    res.status(500).json({ error: "Payment processing failed: " + (error instanceof Error ? error.message : String(error)) });
  }
});

export default router;
