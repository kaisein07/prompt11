import { Router, type IRouter } from "express";
import { PaymentModel, UserModel } from "@workspace/db";
import type { IPayment } from "@workspace/db";
import { CreatePaymentBody, GetPaymentsResponse, CreatePaymentResponse } from "@workspace/api-zod";
import { authenticate, requireAdmin } from "../middlewares/authenticate";

const router: IRouter = Router();

function toPaymentJson(p: IPayment & { id: number }) {
  return {
    id: p.id, userId: p.userId, transactionRef: p.transactionRef,
    amount: p.amount, currency: p.currency, status: p.status, createdAt: p.createdAt,
  };
}

// GET /api/payments (admin only)
router.get("/payments", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const payments = await PaymentModel.find().sort({ createdAt: -1 });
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

  const payment = new PaymentModel({ userId, transactionRef, amount, currency, status: "completed" });
  await payment.save();

  await UserModel.findOneAndUpdate({ id: userId }, { isPremium: true });

  res.status(201).json(CreatePaymentResponse.parse(toPaymentJson(payment)));
});

export default router;
