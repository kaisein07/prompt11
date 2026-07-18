import { pgTable, serial, text, boolean, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const promptsTable = pgTable("prompts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  projectType: text("project_type").notNull(),
  niche: text("niche").notNull(),
  description: text("description").notNull(),
  imageUrl: text("image_url"),
  destination: text("destination").notNull(),
  style: text("style").notNull(),
  aiPreference: text("ai_preference"),
  aiTool: text("ai_tool").notNull().default("ChatGPT"),
  generatedText: text("generated_text").notNull(),
  aiTips: text("ai_tips"),
  isFavorite: boolean("is_favorite").notNull().default(false),
  feedback: text("feedback"), // 'positive' | 'negative' | null
  feedbackComment: text("feedback_comment"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertPromptSchema = createInsertSchema(promptsTable).omit({ id: true, createdAt: true });
export type InsertPrompt = z.infer<typeof insertPromptSchema>;
export type Prompt = typeof promptsTable.$inferSelect;
