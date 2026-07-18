import { Router, type IRouter } from "express";
import { eq, count, sql } from "drizzle-orm";
import { db, usersTable, promptsTable, paymentsTable, configTable } from "@workspace/db";
import {
  UpdateAdminUserParams, UpdateAdminUserBody, UpdateAdminConfigBody,
  GetAdminUsersResponse, UpdateAdminUserResponse, GetAdminStatsResponse,
  GetAdminConfigResponse, UpdateAdminConfigResponse,
} from "@workspace/api-zod";
import { authenticate } from "../middlewares/authenticate";
import { requireAdmin } from "../middlewares/authenticate";

const router: IRouter = Router();

function toUserJson(u: typeof usersTable.$inferSelect) {
  return {
    id: u.id, name: u.name, email: u.email, role: u.role,
    isPremium: u.isPremium, promptsUsed: u.promptsUsed, createdAt: u.createdAt,
  };
}

// GET /api/admin/users
router.get("/admin/users", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const users = await db.select().from(usersTable).orderBy(usersTable.createdAt);
  res.json(GetAdminUsersResponse.parse(users.map(toUserJson)));
});

// PATCH /api/admin/users/:id
router.patch("/admin/users/:id", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const params = UpdateAdminUserParams.safeParse(req.params);
  const body = UpdateAdminUserBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Données invalides" });
    return;
  }
  const updates: Partial<typeof usersTable.$inferInsert> = {};
  if (body.data.isPremium !== undefined) updates.isPremium = body.data.isPremium;
  if (body.data.role !== undefined) updates.role = body.data.role;

  const [updated] = await db.update(usersTable).set(updates)
    .where(eq(usersTable.id, params.data.id)).returning();
  if (!updated) {
    res.status(404).json({ error: "Utilisateur introuvable" });
    return;
  }
  res.json(UpdateAdminUserResponse.parse(toUserJson(updated)));
});

// GET /api/admin/stats
router.get("/admin/stats", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const [totalUsersRow] = await db.select({ count: count() }).from(usersTable);
  const [premiumRow] = await db.select({ count: count() }).from(usersTable)
    .where(eq(usersTable.isPremium, true));
  const [totalPromptsRow] = await db.select({ count: count() }).from(promptsTable);

  const totalUsers = totalUsersRow?.count ?? 0;
  const premiumUsers = premiumRow?.count ?? 0;
  const totalPrompts = totalPromptsRow?.count ?? 0;
  const conversionRate = totalUsers > 0 ? Math.round((premiumUsers / totalUsers) * 10000) / 100 : 0;

  // Revenue: sum of completed payments
  const revenueRows = await db.select({ total: sql<string>`COALESCE(SUM(amount), 0)` })
    .from(paymentsTable).where(eq(paymentsTable.status, "completed"));
  const revenue = parseFloat(revenueRows[0]?.total ?? "0");

  // Category counts (niche)
  const categoryRows = await db.select({
    category: promptsTable.niche,
    cnt: count(),
  }).from(promptsTable).groupBy(promptsTable.niche).orderBy(sql`count(*) desc`).limit(10);

  res.json(GetAdminStatsResponse.parse({
    totalUsers, premiumUsers, totalPrompts, conversionRate, revenue,
    categoryCounts: categoryRows.map(r => ({ category: r.category, count: r.cnt })),
  }));
});

// GET /api/admin/config
router.get("/admin/config", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const cfg = await db.select().from(configTable).orderBy(configTable.key);
  res.json(GetAdminConfigResponse.parse(cfg.map(c => ({ key: c.key, value: c.value }))));
});

// PUT /api/admin/config
router.put("/admin/config", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const parsed = UpdateAdminConfigBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  for (const entry of parsed.data.entries) {
    await db.insert(configTable).values({ key: entry.key, value: entry.value })
      .onConflictDoUpdate({ target: configTable.key, set: { value: entry.value, updatedAt: new Date() } });
  }
  const cfg = await db.select().from(configTable).orderBy(configTable.key);
  res.json(UpdateAdminConfigResponse.parse(cfg.map(c => ({ key: c.key, value: c.value }))));
});

export default router;
