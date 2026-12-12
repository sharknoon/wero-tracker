import { db } from "@/db";
import { banks } from "@/db/schema/banks";
import { contributions, NewContribution } from "@/db/schema/contributions";
import { downloadFile } from "@/lib/download";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { revalidateTag } from "next/cache";
import z from "zod";

// Author of the contributions created by the Wero import (see instrumentation.ts)
export const WERO_IMPORT_USER_ID = "system";

const timestamps = { createdAt: true, updatedAt: true } as const;
const logo = { logoUrl: true, logoChecksum: true } as const;

// Contributions from users never carry a logo
export const bankContributionSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("add"),
    data: createInsertSchema(banks)
      .strict()
      .omit({ ...logo, ...timestamps })
      .extend({ id: z.uuid().optional() }),
    reason: z.string().max(2000).optional(),
  }),
  z.strictObject({
    action: z.union([z.literal("edit"), z.literal("delete")]),
    data: createSelectSchema(banks)
      .strict()
      .omit({ ...logo, ...timestamps }),
    reason: z.string().max(2000),
  }),
]);
export type BankContribution = z.infer<typeof bankContributionSchema>;

// Only the Wero import may supply a logo
const weroBankContributionSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("add"),
    data: createInsertSchema(banks)
      .strict()
      .omit(timestamps)
      .extend({ id: z.uuid().optional() }),
    reason: z.string().max(2000).optional(),
  }),
  z.strictObject({
    action: z.literal("edit"),
    data: createSelectSchema(banks).strict().omit(timestamps),
    reason: z.string().max(2000),
  }),
]);
type WeroBankContribution = z.infer<typeof weroBankContributionSchema>;

/**
 * Stores an already validated bank contribution. Not a server action, the
 * caller is responsible for validating the data and for the author.
 */
export async function insertBankContribution(
  contribution: BankContribution | WeroBankContribution,
  userId: string,
): Promise<void> {
  let previousData = null;
  if (contribution.action === "edit" || contribution.action === "delete") {
    for (const app of contribution.data.bankingApps) {
      const { checksum: appIconChecksum } = await downloadFile(app.iconUrl);
      app.iconChecksum = appIconChecksum;
    }

    const existing = await db.query.banks.findFirst({
      where: (b, { eq }) => eq(b.id, contribution.data.id),
    });
    if (existing) {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { createdAt, updatedAt, ...bank } = existing;

      previousData = bank;
    }
  }

  const newContribution: NewContribution = {
    type: "bank",
    action: contribution.action,
    status: "pending",
    data: contribution.data,
    previousData,
    reason: contribution.reason || null,
    userId,
  };
  await db.insert(contributions).values(newContribution);

  revalidateTag("contributions", "max");
}

/**
 * Creates a contribution authored by the Wero import. Must never be reachable
 * from the client, as it's the only way to set a custom logo.
 */
export async function createWeroBankContribution(
  contribution: WeroBankContribution,
): Promise<{ success: boolean; message: string }> {
  const result = weroBankContributionSchema.safeParse(contribution);
  if (!result.success) {
    return {
      success: false,
      message: "Invalid contribution data: " + z.prettifyError(result.error),
    };
  }

  await insertBankContribution(contribution, WERO_IMPORT_USER_ID);

  return { success: true, message: "Contribution submitted successfully" };
}
