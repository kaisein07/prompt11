import mongoose, { Schema, type HydratedDocument } from "mongoose";
import { getNextId } from "./Counter";

const paymentSchema = new Schema(
  {
    id:             { type: Number, unique: true, index: true },
    userId:         { type: Number, required: true, index: true },
    transactionRef: { type: String, required: true },
    amount:         { type: Number, required: true },
    currency:       { type: String, default: "FCFA" },
    status:         { type: String, default: "completed" },
    createdAt:      { type: Date, default: () => new Date() },
  },
  { id: false, versionKey: false }
);

paymentSchema.pre("save", async function (next) {
  if (this.isNew && !this.id) {
    this.id = await getNextId("payments");
  }
  next();
});

export type IPayment = {
  id: number;
  userId: number;
  transactionRef: string;
  amount: number;
  currency: string;
  status: string;
  createdAt: Date;
};

export type PaymentDoc = HydratedDocument<IPayment>;

export const PaymentModel =
  (mongoose.models["Payment"] as mongoose.Model<IPayment>) ||
  mongoose.model<IPayment>("Payment", paymentSchema);
