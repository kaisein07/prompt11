import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, paymentsTable, usersTable } from "@workspace/db";
import {
  CreatePaymentBody, GetPaymentsResponse, CreatePaymentResponse,
} from "@workspace/api-zod";
import { authenticate } from "../middlewares/authenticate";
import { requireAdmin } from "../middlewares/authenticate";

const router: IRouter = Router();

function toPaymentJson(p: typeof paymentsTable.$inferSelect) {
  return {
    id: p.id, userId: p.userId, transactionRef: p.transactionRef,
    amount: parseFloat(p.amount as unknown as string), currency: p.currency,
    status: p.status, createdAt: p.createdAt,
  };
}

// GET /api/payments (admin)
router.get("/payments", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const payments = await db.select().from(paymentsTable).orderBy(desc(paymentsTable.createdAt));
  res.json(GetPaymentsResponse.parse(payments.map(toPaymentJson)));
});

// POST /api/payments — user upgrades to premium
router.post("/payments", authenticate, async (req, res): Promise<void> => {
  const parsed = CreatePaymentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { transactionRef, amount, currency } = parsed.data;
  const userId = req.user!.userId;

  const [payment] = await db.insert(paymentsTable).values({
    userId, transactionRef, amount: String(amount), currency, status: "completed",
  }).returning();

  // Upgrade user to premium
  await db.update(usersTable).set({ isPremium: true }).where(eq(usersTable.id, userId));

  res.status(201).json(CreatePaymentResponse.parse(toPaymentJson(payment)));
});

export default router;
