import { db } from "@/db";
import { contributions, NewContribution } from "@/db/schema/contributions";
import { merchants } from "@/db/schema/merchants";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { revalidateTag } from "next/cache";
import z from "zod";

const timestamps = { createdAt: true, updatedAt: true } as const;
const logo = { logoUrl: true, logoChecksum: true } as const;

// Merchant logos are always resolved from the website, never contributed
export const merchantContributionSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("add"),
    data: createInsertSchema(merchants)
      .strict()
      .omit({ id: true, ...logo, ...timestamps }),
  }),
  z.strictObject({
    action: z.union([z.literal("edit"), z.literal("delete")]),
    data: createSelectSchema(merchants)
      .strict()
      .omit({ ...logo, ...timestamps }),
    reason: z.string().max(2000),
  }),
]);
export type MerchantContribution = z.infer<typeof merchantContributionSchema>;

/**
 * Stores an already validated merchant contribution. Not a server action, the
 * caller is responsible for validating the data and for the author.
 */
export async function insertMerchantContribution(
  contribution: MerchantContribution,
  userId: string,
): Promise<void> {
  let previousData = null;
  if (contribution.action === "edit" || contribution.action === "delete") {
    const existing = await db.query.merchants.findFirst({
      where: (m, { eq }) => eq(m.id, contribution.data.id),
    });
    if (existing) {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { createdAt, updatedAt, ...rest } = existing;
      previousData = rest;
    }
  }

  const newContribution: NewContribution = {
    type: "merchant",
    action: contribution.action,
    status: "pending",
    data: contribution.data,
    previousData,
    reason: "reason" in contribution ? contribution.reason : null,
    userId,
  };
  await db.insert(contributions).values(newContribution);

  revalidateTag("contributions", "max");
}
