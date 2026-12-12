import {
  index,
  json,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { users } from "./auth";
import { Merchant, NewMerchant } from "./merchants";
import { Bank, NewBank } from "./banks";

export const contributionTypes = pgEnum("contribution_types", [
  "bank",
  "merchant",
]);
export type ContributionType = (typeof contributionTypes.enumValues)[number];

export const contributionActions = pgEnum("contribution_actions", [
  "add",
  "edit",
  "delete",
]);
export type ContributionAction =
  (typeof contributionActions.enumValues)[number];

export const contributionStatuses = pgEnum("contribution_statuses", [
  "pending",
  "approved",
  "rejected",
]);
export type ContributionStatus =
  (typeof contributionStatuses.enumValues)[number];

export type AddMerchantContributionData = Omit<
  NewMerchant,
  "id" | "logoUrl" | "logoChecksum" | "createdAt" | "updatedAt"
>;
export type EditOrDeleteMerchantContributionData = Omit<
  Merchant,
  "logoUrl" | "logoChecksum" | "createdAt" | "updatedAt"
>;
export type MerchantContributionData =
  AddMerchantContributionData | EditOrDeleteMerchantContributionData;

export type AddBankContributionData = Omit<
  NewBank,
  "id" | "logoUrl" | "logoChecksum" | "createdAt" | "updatedAt"
> & { id?: string; logoUrl?: string; logoChecksum?: string };
export type EditOrDeleteBankContributionData = Omit<
  Bank,
  "logoUrl" | "logoChecksum" | "createdAt" | "updatedAt"
> & { logoUrl?: string; logoChecksum?: string };
export type BankContributionData =
  AddBankContributionData | EditOrDeleteBankContributionData;

export const contributions = pgTable(
  "contributions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: contributionTypes("type").notNull(),
    action: contributionActions("action").notNull(),
    status: contributionStatuses("status").default("pending").notNull(),
    data: json("data")
      .$type<BankContributionData | MerchantContributionData>()
      .notNull(),
    previousData: json("previous_data").$type<
      BankContributionData | MerchantContributionData
    >(),
    reason: text("reason"),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, {
        onDelete: "cascade",
      }),
    reviewerId: text("reviewer_id").references(() => users.id, {
      onDelete: "set null",
    }),
    reviewNote: text("review_note"),
    coAuthorId: text("co_author_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("contributions_status_idx").on(table.status),
    index("contributions_type_idx").on(table.type),
    index("contributions_user_id_idx").on(table.userId),
    index("contributions_created_at_idx").on(table.createdAt),
  ],
);
export type Contribution = typeof contributions.$inferSelect;
export type NewContribution = typeof contributions.$inferInsert;

export const contributionsRelations = relations(contributions, ({ one }) => ({
  user: one(users, {
    fields: [contributions.userId],
    references: [users.id],
  }),
  reviewer: one(users, {
    fields: [contributions.reviewerId],
    references: [users.id],
  }),
  coAuthor: one(users, {
    fields: [contributions.coAuthorId],
    references: [users.id],
  }),
}));
