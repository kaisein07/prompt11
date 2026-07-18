import { Router, type IRouter } from "express";
import { db, configTable } from "@workspace/db";

const router: IRouter = Router();

// GET /api/config — public route, returns safe config values (price, limits)
router.get("/config", async (_req, res): Promise<void> => {
  const rows = await db.select().from(configTable);
  const cfg: Record<string, string> = {};
  for (const row of rows) {
    cfg[row.key] = row.value;
  }
  res.json({
    premium_price: cfg["premium_price"] ?? "10000 FCFA",
    free_limit: cfg["free_limit"] ?? "5",
  });
});

export default router;
