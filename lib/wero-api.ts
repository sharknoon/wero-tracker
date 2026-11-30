import z from "zod";

const countriesSchema = z.array(z.string().uppercase().length(2));

const paymentUseCaseSchema = z.enum([
  "SingleP2P",
  "SingleImmediatePayments",
  "EventDependentPayments",
  "SubscriptionPayments",
  "C2CPayments",
  "ConsumerPresentFuturePaymentPayments",
]);

const appUseCaseSchema = z.enum([
  "share",
  "market",
  "wupLinkConsumer",
  "fallback",
  "ecom",
  "mcom",
]);

const appSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  iconUrl: z.url(),
  universalLink: z.url(),
  useCases: z.array(appUseCaseSchema).default([]),
  supportsDesktop: z.boolean().default(false),
});

const p2pSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("p2p"),
    brands: z.array(
      z.strictObject({
        id: z.uuid(),
        name: z.string(),
        aliases: z.array(z.string()),
        countries: countriesSchema,
        logoUrl: z.url(),
        banks: z.array(
          z.strictObject({
            id: z.uuid(),
            name: z.string(),
            bankContext: z.string().optional(),
            appIds: z.array(z.string()),
            aliases: z.array(z.string()).default([]),
            countries: countriesSchema.default([]),
            logoUrl: z.url().optional(),
            supportsStandaloneApp: z.boolean(),
          }),
        ),
        apps: z.array(appSchema),
      }),
    ),
    standaloneAppResource: z.strictObject({
      name: z.literal("Wero"),
      iconUrl: z.url(),
      universalLink: z.literal("https://app.weropay.eu"),
    }),
  }),
});

const ecommerceSchema = z.array(
  z.strictObject({
    id: z.uuid(),
    name: z.string(),
    aliases: z.array(z.string()),
    countries: countriesSchema,
    logoUrl: z.url(),
    banks: z.array(
      z.strictObject({
        id: z.uuid(),
        name: z.string(),
        bankContext: z.string().optional(),
        appIds: z.array(z.string()),
        aliases: z.array(z.string()).default([]),
        countries: countriesSchema.default([]),
        logoUrl: z.url(),
        supportsStandaloneApp: z.boolean(),
        fieldTesting: z.boolean(),
        supportedPaymentUseCases: z.array(paymentUseCaseSchema),
        progressiveEcommerceRollout: z.boolean(),
        apps: z.array(appSchema.extend({ bankName: z.string() })),
      }),
    ),
    apps: z.array(appSchema),
  }),
);

const comingSoonSchema = z.strictObject({
  type: z.literal("comingSoonBanks"),
  comingSoonBanks: z.array(
    z.strictObject({
      id: z.uuid(),
      name: z.string(),
      appIds: z.array(z.string()),
      countries: countriesSchema,
      logoUrl: z.url(),
      fieldTesting: z.boolean(),
      supportedPaymentUseCases: z.array(paymentUseCaseSchema),
      comingSoonPaymentUseCases: z.array(
        z.strictObject({
          useCase: paymentUseCaseSchema,
          expectedLaunchDate: z.iso.date(),
        }),
      ),
    }),
  ),
});

export type PaymentUseCase = z.infer<typeof paymentUseCaseSchema>;

export type WeroBrand = {
  id: string;
  name: string;
  aliases: string[];
  logoUrl: string;
};

export type WeroBank = {
  id: string;
  brandId: string;
  name: string;
  bankContext?: string;
  aliases: string[];
  countries: string[];
  logoUrl?: string;
  appIds: string[];
  supportsStandaloneApp: boolean;
  fieldTesting: boolean;
  progressiveEcommerceRollout: boolean;
  supportedPaymentUseCases: PaymentUseCase[];
  comingSoonPaymentUseCases: {
    useCase: PaymentUseCase;
    expectedLaunchDate: string;
  }[];
};

export type WeroApp = z.infer<typeof appSchema>;

export type WeroData = {
  brands: WeroBrand[];
  banks: WeroBank[];
  apps: WeroApp[];
};

// Placeholder the eCommerce API uses for the standalone Wero app, which is
// already covered by WeroBank.supportsStandaloneApp
const STANDALONE_APP_ID = "STANDALONE_APP_ID";

async function fetchAndParse<T>(url: string, schema: z.ZodType<T>) {
  const response = await fetch(url);
  const result = schema.safeParse(await response.json());
  if (!result.success) {
    throw new Error(
      `Invalid data from ${url}: ${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}

function unique<T>(values: T[]) {
  return Array.from(new Set(values));
}

/**
 * Fetches the P2P, eCommerce and coming soon APIs and merges them back into
 * the brand -> bank -> app tables they are all derived from. The P2P and
 * eCommerce APIs share their brand, bank and app ids.
 */
export async function fetchWeroData(): Promise<WeroData> {
  const [p2p, ecommerce, comingSoon] = await Promise.all([
    fetchAndParse("https://start.weropay.eu/api/brands", p2pSchema),
    fetchAndParse("https://pay.weropay.eu/api/brands", ecommerceSchema),
    fetchAndParse("https://pay.weropay.eu/api/coming-soon", comingSoonSchema),
  ]);

  const brands = new Map<string, WeroBrand>();
  const banks = new Map<string, WeroBank>();
  const apps = new Map<string, WeroApp>();

  function addBrand({ id, name, aliases, logoUrl }: WeroBrand) {
    brands.set(id, { id, name, aliases, logoUrl });
  }

  function addApp({ id, name, iconUrl, universalLink, ...app }: WeroApp) {
    if (id === STANDALONE_APP_ID) return;
    const existing = apps.get(id);
    apps.set(id, {
      id,
      name,
      iconUrl,
      universalLink,
      useCases: unique([...(existing?.useCases ?? []), ...app.useCases]),
      supportsDesktop: !!existing?.supportsDesktop || app.supportsDesktop,
    });
  }

  function addBank(bank: WeroBank) {
    bank.appIds = bank.appIds.filter((id) => id !== STANDALONE_APP_ID);
    const existing = banks.get(bank.id);
    if (!existing) {
      banks.set(bank.id, bank);
      return;
    }
    banks.set(bank.id, {
      ...existing,
      aliases: unique([...existing.aliases, ...bank.aliases]),
      countries: unique([...existing.countries, ...bank.countries]),
      logoUrl: existing.logoUrl ?? bank.logoUrl,
      appIds: unique([...existing.appIds, ...bank.appIds]),
      supportsStandaloneApp:
        existing.supportsStandaloneApp || bank.supportsStandaloneApp,
      fieldTesting: existing.fieldTesting || bank.fieldTesting,
      progressiveEcommerceRollout:
        existing.progressiveEcommerceRollout ||
        bank.progressiveEcommerceRollout,
      supportedPaymentUseCases: unique([
        ...existing.supportedPaymentUseCases,
        ...bank.supportedPaymentUseCases,
      ]),
    });
  }

  // Every bank in the P2P API supports P2P payments
  for (const brand of p2p.data.brands) {
    addBrand(brand);
    brand.apps.forEach(addApp);
    for (const bank of brand.banks) {
      addBank({
        ...bank,
        brandId: brand.id,
        fieldTesting: false,
        progressiveEcommerceRollout: false,
        supportedPaymentUseCases: ["SingleP2P"],
        comingSoonPaymentUseCases: [],
      });
    }
  }

  for (const brand of ecommerce) {
    addBrand(brand);
    brand.apps.forEach(addApp);
    for (const { apps: bankApps, ...bank } of brand.banks) {
      bankApps.forEach(addApp);
      addBank({
        ...bank,
        brandId: brand.id,
        appIds: [...bank.appIds, ...bankApps.map((app) => app.id)],
        comingSoonPaymentUseCases: [],
      });
    }
  }

  // Coming soon banks don't reference their brand, so look it up by name or
  // logo. Banks of unknown brands are skipped.
  for (const bank of comingSoon.comingSoonBanks) {
    const matches = (other: { name: string; logoUrl?: string }) =>
      other.logoUrl === bank.logoUrl || other.name === bank.name;
    const brandId =
      [...brands.values()].find(matches)?.id ??
      [...banks.values()].find(matches)?.brandId;
    if (!brandId) continue;
    addBank({
      ...bank,
      brandId,
      aliases: [],
      supportsStandaloneApp: false,
      progressiveEcommerceRollout: false,
    });
  }

  return {
    brands: [...brands.values()],
    banks: [...banks.values()],
    apps: [...apps.values()],
  };
}
