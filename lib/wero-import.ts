import { db } from "@/db";
import {
  Bank,
  banks,
  CountryOverride,
  eCommerceFeatures,
} from "@/db/schema/banks";
import { SupportStatus } from "@/db/schema/support";
import { eq } from "drizzle-orm";
import { createWeroBankContribution } from "@/lib/bank-contributions";
import { deepEqual } from "@/lib/myutils";
import { downloadFile } from "@/lib/download";
import { fetchWeroData, PaymentUseCase, WeroData } from "@/lib/wero-api";

export type WeroImportResult = {
  success: boolean;
  message?: string;
  errors?: string[];
  additions?: string[];
  updates?: string[];
};

type NewBankData = Omit<Bank, "createdAt" | "updatedAt">;

function unique<T>(values: T[]) {
  return Array.from(new Set(values));
}

function createCountryOverride<T>(
  existingOverride: CountryOverride<T>,
  countries: string[],
  newValue: (c: string) => T,
): CountryOverride<T> {
  const newStatus: CountryOverride<T> = { ...existingOverride };
  for (const country of countries) {
    const newValueForCountry = newValue(country);
    // no need to store values multiple times if they are the same as the default
    if (newValueForCountry === newStatus.default) {
      delete newStatus[country];
    } else {
      newStatus[country] = newValueForCountry;
    }
  }
  return newStatus;
}

// Live support always wins. An announcement only replaces statuses that
// aren't already some kind of "supported". Otherwise keep the existing value.
function supportStatus(
  existingOverride: CountryOverride<SupportStatus> | undefined,
  country: string,
  supported: boolean,
  announced = false,
): SupportStatus {
  if (supported) return "supported";
  const existing = existingOverride
    ? (existingOverride[country] ?? existingOverride.default)
    : undefined;
  if (announced && !existing?.startsWith("supported")) return "announced";
  return existing ?? "unsupported";
}

/**
 * Fetches the latest bank data from the Wero APIs and creates "add" or "edit"
 * contributions (authored by the "system" user) for every bank that is new or
 * has changed. A Wero brand is a bank in this tracker.
 */
export async function runWeroImport(): Promise<WeroImportResult> {
  let data: WeroData;
  try {
    data = await fetchWeroData();
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : String(error),
    };
  }

  const banksToUpsert: { existing: boolean; bank: NewBankData }[] = [];

  for (const brand of data.brands) {
    const brandBanks = data.banks.filter((bank) => bank.brandId === brand.id);
    const countries = unique(brandBanks.flatMap((bank) => bank.countries));
    if (countries.length === 0) continue;

    const banksIn = (country: string) =>
      brandBanks.filter((bank) => bank.countries.includes(country));
    const isPUCSupported = (country: string, useCase: PaymentUseCase) =>
      banksIn(country).some((bank) =>
        bank.supportedPaymentUseCases.includes(useCase),
      );
    const isPUCAnnounced = (country: string, useCase: PaymentUseCase) =>
      banksIn(country).some((bank) =>
        bank.comingSoonPaymentUseCases.some((c) => c.useCase === useCase),
      );

    const existingBank = await db.query.banks.findFirst({
      where: eq(banks.id, brand.id),
      columns: { createdAt: false, updatedAt: false },
    });
    const existingApps = existingBank?.bankingApps ?? [];

    // Wero often lists a "share" and a "market" app with the same name, the
    // tracker shows them as a single app (with the link of the "market" app)
    const brandApps = data.apps.filter((app) =>
      brandBanks.some((bank) => bank.appIds.includes(app.id)),
    );
    const appsByName = Map.groupBy(brandApps, (app) =>
      app.name.trim().toLowerCase(),
    );

    const newApps = await Promise.all(
      [...appsByName.values()].map(async (sameNameApps) => {
        const app = sameNameApps[0];
        const appIds = sameNameApps.map((a) => a.id);
        const universalLink = (
          sameNameApps.find((a) => a.useCases.includes("market")) ?? app
        ).universalLink;
        const appCountries = unique(
          brandBanks
            .filter((bank) => bank.appIds.some((id) => appIds.includes(id)))
            .flatMap((bank) => bank.countries),
        );
        const existingApp = existingApps.find((a) => a.id === app.id);
        const iconChecksum = (await downloadFile(app.iconUrl)).checksum;
        const iconChanged = iconChecksum !== existingApp?.iconChecksum;

        return {
          id: app.id,
          name: app.name.trim(),
          iconUrl: (!iconChanged && existingApp?.iconUrl) || app.iconUrl,
          iconChecksum,
          universalLink: createCountryOverride(
            existingApp?.universalLink ?? { default: universalLink },
            appCountries,
            () => universalLink,
          ),
          weroSupport: createCountryOverride<SupportStatus>(
            existingApp?.weroSupport ?? { default: "unsupported" },
            appCountries,
            () => "supported",
          ),
          supportedCountries: unique([
            ...(existingApp?.supportedCountries ?? []),
            ...appCountries,
          ]),
        };
      }),
    );

    // Keep manually added apps, but drop old entries of the apps above
    const brandAppIds = new Set(brandApps.map((app) => app.id));
    const bankingApps = [
      ...newApps,
      ...existingApps.filter((app) => !brandAppIds.has(app.id)),
    ];

    const logoChecksum = (await downloadFile(brand.logoUrl)).checksum;
    const logoChanged = logoChecksum !== existingBank?.logoChecksum;

    const bank: NewBankData = {
      id: brand.id,
      // Country-specific names are curated manually, only the default follows the API
      name: { ...existingBank?.name, default: brand.name.trim() },
      website: existingBank?.website ?? { default: "https://example.com" },
      aliases: unique([...(existingBank?.aliases ?? []), ...brand.aliases]),
      countries: unique([...(existingBank?.countries ?? []), ...countries]),
      logoUrl: (!logoChanged && existingBank?.logoUrl) || brand.logoUrl,
      logoChecksum,
      standaloneAppSupport: createCountryOverride(
        existingBank?.standaloneAppSupport ?? { default: "unsupported" },
        countries,
        (c) =>
          supportStatus(
            existingBank?.standaloneAppSupport,
            c,
            banksIn(c).some((b) => b.supportsStandaloneApp),
          ),
      ),
      p2pPaymentsSupport: createCountryOverride(
        existingBank?.p2pPaymentsSupport ?? { default: "unsupported" },
        countries,
        (c) =>
          supportStatus(
            existingBank?.p2pPaymentsSupport,
            c,
            isPUCSupported(c, "SingleP2P"),
            isPUCAnnounced(c, "SingleP2P"),
          ),
      ),
      eCommercePaymentsSupport: createCountryOverride(
        existingBank?.eCommercePaymentsSupport ?? { default: "unsupported" },
        countries,
        (c) =>
          supportStatus(
            existingBank?.eCommercePaymentsSupport,
            c,
            isPUCSupported(c, "SingleImmediatePayments"),
            isPUCAnnounced(c, "SingleImmediatePayments"),
          ),
      ),
      // Only comes from Wero, so it's simply replaced on every import
      eCommerceFeatures: {
        default: [],
        ...Object.fromEntries(
          countries
            .map((c) => [
              c,
              eCommerceFeatures.filter((f) => isPUCSupported(c, f)),
            ])
            .filter(([, features]) => features.length > 0),
        ),
      },
      // Wero has no POS use case yet, until then the existing status is kept
      posPaymentsSupport: createCountryOverride(
        existingBank?.posPaymentsSupport ?? { default: "unsupported" },
        countries,
        (c) => supportStatus(existingBank?.posPaymentsSupport, c, false),
      ),
      bankingApps,
      notes: existingBank?.notes ?? {
        default: "Automatically imported from Wero API",
      },
    };

    if (!deepEqual(bank, existingBank)) {
      banksToUpsert.push({ existing: !!existingBank, bank });
    }
  }

  const errors: string[] = [];
  const additions: string[] = [];
  const updates: string[] = [];
  for (const { existing, bank } of banksToUpsert) {
    const { success, message } = await createWeroBankContribution(
      existing
        ? {
            action: "edit",
            data: bank,
            reason: "Automated update from Wero API",
          }
        : {
            action: "add",
            data: bank,
            reason: "Automated addition from Wero API",
          },
    );
    if (!success) {
      errors.push(
        `Failed to create contribution for bank ${bank.name.default}: ${message}`,
      );
    } else {
      (existing ? updates : additions).push(
        `${bank.name.default} (${bank.id})`,
      );
    }
  }

  if (errors.length > 0) {
    return {
      success: false,
      message: "Some contributions failed to create",
      errors,
      additions,
      updates,
    };
  }

  return { success: true, additions, updates };
}
