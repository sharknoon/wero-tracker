"use server";

import { db } from "@/db";
import {
  AddBankContributionData as AddBankContributionData,
  AddMerchantContributionData,
  BankContributionData,
  Contribution,
  contributions,
  ContributionStatus,
  ContributionType,
  EditOrDeleteBankContributionData,
  EditOrDeleteMerchantContributionData,
  MerchantContributionData,
} from "@/db/schema/contributions";
import { auth } from "@/lib/auth";
import { and, count, eq } from "drizzle-orm";
import { headers } from "next/headers";
import z from "zod";
import { cacheTag, updateTag } from "next/cache";
import { createBank, deleteBank, updateBank } from "./bank-actions";
import {
  createMerchant,
  deleteMerchant,
  updateMerchant,
} from "./merchant-actions";
import { requireAdmin, requireSession } from "./session-actions";
import {
  BankContribution,
  bankContributionSchema,
  insertBankContribution,
  WERO_IMPORT_USER_ID,
} from "@/lib/bank-contributions";
import {
  MerchantContribution,
  merchantContributionSchema,
  insertMerchantContribution,
} from "@/lib/merchant-contributions";
import { withoutLogo } from "@/lib/logo";
import { CONTRIBUTIONS_PAGE_SIZE } from "@/lib/constants";
import stableStringify from "json-stable-stringify";

export async function createMerchantContribution(
  contribution: MerchantContribution,
): Promise<{ success: boolean; message: string }> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) {
    return { success: false, message: "Unauthorized" };
  }

  const result = merchantContributionSchema.safeParse(contribution);
  if (!result.success) {
    return {
      success: false,
      message: "Invalid contribution data: " + z.prettifyError(result.error),
    };
  }

  await insertMerchantContribution(contribution, session.user.id);

  return { success: true, message: "Contribution submitted successfully" };
}

export async function createBankContribution(
  contribution: BankContribution,
): Promise<{ success: boolean; message: string }> {
  const session = await requireSession();

  const result = bankContributionSchema.safeParse(contribution);
  if (!result.success) {
    return {
      success: false,
      message: "Invalid contribution data: " + z.prettifyError(result.error),
    };
  }

  await insertBankContribution(contribution, session.user.id);

  return { success: true, message: "Contribution submitted successfully" };
}

export type ContributionWithRelations = Awaited<
  ReturnType<typeof getContributions>
>["contributions"][number];
export async function getContributions(
  status?: ContributionStatus,
  type?: ContributionType,
  page: number = 1,
) {
  "use cache";
  cacheTag("contributions");

  const conditions = [];
  if (status) conditions.push(eq(contributions.status, status));
  if (type) conditions.push(eq(contributions.type, type));
  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [rows, [{ total }]] = await Promise.all([
    db.query.contributions.findMany({
      where,
      with: {
        user: {
          columns: {
            id: true,
            name: true,
            image: true,
          },
        },
        reviewer: {
          columns: {
            id: true,
            name: true,
            image: true,
          },
        },
        coAuthor: {
          columns: {
            id: true,
            name: true,
            image: true,
          },
        },
      },
      orderBy: (c, { desc }) => [desc(c.createdAt)],
      limit: CONTRIBUTIONS_PAGE_SIZE,
      offset: (page - 1) * CONTRIBUTIONS_PAGE_SIZE,
    }),
    db.select({ total: count() }).from(contributions).where(where),
  ]);

  return { contributions: rows, totalCount: total };
}

export async function getContributionCounts() {
  "use cache";
  cacheTag("contributions");

  const rows = await db
    .select({ status: contributions.status, count: count() })
    .from(contributions)
    .groupBy(contributions.status);

  const counts = { total: 0, pending: 0, approved: 0, rejected: 0 };
  for (const row of rows) {
    counts[row.status] = row.count;
    counts.total += row.count;
  }
  return counts;
}

export async function deleteContribution(
  id: string,
): Promise<{ success: boolean; message: string }> {
  const session = await requireSession();

  const existing = await db.query.contributions.findFirst({
    where: (c, { eq }) => eq(c.id, id),
  });

  const isAdmin = session.user.role === "admin";

  if (!existing || (!isAdmin && existing.userId !== session.user.id)) {
    return { success: false, message: "Contribution not found" };
  }

  if (existing.status !== "pending") {
    return {
      success: false,
      message: "Only pending contributions can be deleted",
    };
  }

  await db
    .delete(contributions)
    .where(
      and(
        eq(contributions.id, id),
        eq(contributions.userId, existing.userId),
        eq(contributions.status, "pending"),
      ),
    );

  updateTag("contributions");

  return { success: true, message: "Contribution deleted successfully" };
}

export async function updateContributionData(
  id: string,
  data: BankContributionData | MerchantContributionData,
): Promise<{ success: boolean; message: string }> {
  const session = await requireSession();

  const existing = await db.query.contributions.findFirst({
    where: (c, { eq }) => eq(c.id, id),
  });

  if (!existing) {
    return { success: false, message: "Contribution not found" };
  }
  if (session.user.role !== "admin" && session.user.id !== existing.userId) {
    throw new Error("Unauthorized");
  }
  if (existing.status !== "pending") {
    return {
      success: false,
      message: "Only pending contributions can be edited",
    };
  }
  if (existing.action === "delete") {
    return {
      success: false,
      message: "Deletion contributions cannot be edited",
    };
  }

  // Logos are never accepted from the client, only contributions of the Wero
  // import keep the one they were created with
  const keepsLogo =
    existing.type === "bank" && existing.userId === WERO_IMPORT_USER_ID;
  const currentData = keepsLogo ? existing.data : withoutLogo(existing.data);
  data = withoutLogo(data);

  const reason = existing.reason ?? "";
  const result =
    existing.type === "merchant"
      ? merchantContributionSchema.safeParse(
          existing.action === "add"
            ? { action: existing.action, data }
            : { action: existing.action, data, reason },
        )
      : bankContributionSchema.safeParse({
          action: existing.action,
          data,
          reason,
        });
  if (!result.success) {
    return {
      success: false,
      message: "Invalid contribution data: " + z.prettifyError(result.error),
    };
  }

  if (keepsLogo) {
    const { logoUrl, logoChecksum } = existing.data as BankContributionData;
    data = { ...data, logoUrl, logoChecksum } as BankContributionData;
  }

  if (stableStringify(data) === stableStringify(currentData)) {
    return { success: true, message: "No changes made" };
  }

  await db
    .update(contributions)
    .set({
      data,
      coAuthorId:
        session.user.id === existing.userId
          ? existing.coAuthorId
          : session.user.id,
    })
    .where(and(eq(contributions.id, id), eq(contributions.status, "pending")));

  updateTag("contributions");

  return { success: true, message: "Contribution updated successfully" };
}

export async function rejectOrApproveContribution(
  id: string,
  action: Exclude<ContributionStatus, "pending">,
  reviewNote: string,
): Promise<{ success: boolean; message: string }> {
  const session = await requireAdmin();

  const existing = await db.query.contributions.findFirst({
    where: (c, { eq }) => eq(c.id, id),
  });

  if (!existing) {
    return { success: false, message: "Contribution not found" };
  }

  if (existing.status !== "pending") {
    return {
      success: false,
      message: "Only pending contributions can be approved or rejected",
    };
  }

  // Only the Wero import may set a logo, older contributions of users may
  // still carry one
  const data =
    existing.type === "bank" && existing.userId === WERO_IMPORT_USER_ID
      ? existing.data
      : withoutLogo(existing.data);

  await db.transaction(async (tx) => {
    const updateData: Partial<Contribution> = {
      status: action,
      reviewNote,
      reviewerId: session.user.id,
    };

    await tx
      .update(contributions)
      .set(updateData)
      .where(eq(contributions.id, id));

    if (action === "approved") {
      if (existing.type === "merchant") {
        if (existing.action === "add") {
          const addData = data as AddMerchantContributionData;
          await createMerchant(addData);
        } else if (existing.action === "edit") {
          const editData = data as EditOrDeleteMerchantContributionData;
          await updateMerchant(editData);
        } else if (existing.action === "delete") {
          const deleteData = data as EditOrDeleteMerchantContributionData;
          await deleteMerchant(deleteData.id);
        }
      } else if (existing.type === "bank") {
        if (existing.action === "add") {
          const addData = data as AddBankContributionData;
          await createBank(addData);
        } else if (existing.action === "edit") {
          const editData = data as EditOrDeleteBankContributionData;
          await updateBank(editData);
        } else if (existing.action === "delete") {
          const deleteData = data as EditOrDeleteBankContributionData;
          await deleteBank(deleteData.id);
        }
      }
    }
  });

  updateTag("contributions");

  return {
    success: true,
    message: `Contribution ${action} successfully`,
  };
}
