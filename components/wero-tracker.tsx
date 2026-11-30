"use client";

import {
  useState,
  useMemo,
  useSyncExternalStore,
  useCallback,
  Suspense,
} from "react";
import { useSearchParams } from "next/navigation";
import { Header } from "./header";
import { StatsOverview } from "./stats-overview";
import { FilterBar } from "./filter-bar";
import { Legend } from "./legend";
import { BankCountrySection } from "./bank-country-section";
import { MerchantCategorySection } from "./merchant-category-section";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Landmark, Plus, Rss, SearchX, Store } from "lucide-react";
import { Button } from "./ui/button";
import { EditorProvider, useEditor } from "@/lib/editor-context";
import { countries } from "@/lib/constants";
import { MerchantDialog } from "./merchant-dialog";
import { BankDialog } from "./bank-dialog";
import { Merchant } from "@/db/schema/merchants";
import { SupportStatus } from "@/db/schema/support";
import { WeroData } from "@/app/page";
import { useSession } from "@/lib/session-context";
import { calculateWeroSupport } from "@/lib/bank-helper";

type ViewType = "banks" | "merchants";

interface WeroTrackerProps {
  data: WeroData;
}

export function WeroTracker({ data }: WeroTrackerProps) {
  return (
    <EditorProvider>
      <Suspense fallback={<div className="text-center py-20">Loading...</div>}>
        <WeroTrackerContent data={data} />
      </Suspense>
      <MerchantDialog />
      <BankDialog />
    </EditorProvider>
  );
}

function WeroTrackerContent({ data }: WeroTrackerProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatuses, setSelectedStatuses] = useState<SupportStatus[]>([]);

  const { openEditorDialog } = useEditor();
  const searchParams = useSearchParams();
  const session = useSession();

  const [activeView, setActiveViewState] = useState<ViewType>(
    searchParams.get("view") === "merchants" ? "merchants" : "banks",
  );
  const setActiveView = useCallback((view: ViewType) => {
    setActiveViewState(view);
    const url = new URL(window.location.href);
    if (view === "banks") {
      url.searchParams.delete("view");
    } else {
      url.searchParams.set("view", view);
    }
    window.history.replaceState(null, "", url);
  }, []);

  const sourceRepository = "https://github.com/sharknoon/wero-tracker";
  const ownerGitHub = "https://github.com/sharknoon";
  const contributionGuidelines =
    "https://github.com/sharknoon/wero-tracker/blob/main/README.md#contribution";
  const officialWeroWebsite = "https://wero-wallet.eu";

  // Get user's country from browser locale (using useSyncExternalStore to avoid hydration mismatch)
  const userCountry = useSyncExternalStore(
    () => () => {}, // No subscription needed for static value
    () => {
      // Client: extract country from browser locale
      const locale = navigator.language || navigator.languages?.[0];
      if (locale) {
        const parts = locale.split("-");
        if (parts.length === 1 && parts[0].length === 2) {
          return parts[0].toUpperCase();
        } else if (parts.length > 1 && parts[1].length === 2) {
          return parts[1].toUpperCase();
        }
      }
      return null;
    },
    () => null, // Server: return null to avoid hydration mismatch
  );

  // Group banks by country
  const filteredBanksByCountry = useMemo(() => {
    const countryMap = new Map<string, WeroData["banks"]>();

    data.banks
      // name filter
      .filter((bank) => {
        const query = searchQuery.trim().toLowerCase();
        if (query) {
          const bankNames = [
            ...Object.values(bank.name).map((n) => n.toLowerCase()),
            ...bank.aliases.map((a) => a.toLowerCase()),
          ];
          const matchesName = bankNames.some((name) => name.includes(query));
          if (!matchesName) {
            return false;
          }
        }
        return true;
      })
      .forEach((bank) => {
        bank.countries
          // only show supported countries
          .filter((code) => countries.includes(code))
          // status filter
          .filter(
            (code) =>
              selectedStatuses.length === 0 ||
              selectedStatuses.includes(calculateWeroSupport(bank, code)),
          )
          .forEach((countryCode) => {
            if (!countryMap.has(countryCode)) {
              countryMap.set(countryCode, []);
            }
            countryMap.get(countryCode)!.push(bank);
          });
      });

    return countryMap;
  }, [data.banks, searchQuery, selectedStatuses]);

  // Group merchants by category
  const filteredMerchantsByCategory = useMemo(() => {
    const categoryMap = new Map<Merchant["category"], Merchant[]>();

    data.merchants
      // name filter
      .filter((merchant) => {
        const query = searchQuery.trim().toLowerCase();
        if (query) {
          const merchantNames = [
            merchant.name.toLowerCase(),
            ...merchant.aliases.map((a) => a.toLowerCase()),
          ];
          const matchesName = merchantNames.some((name) =>
            name.includes(query),
          );
          if (!matchesName) {
            return false;
          }
        }
        return true;
      })
      .filter(
        (merchant) =>
          selectedStatuses.length === 0 ||
          selectedStatuses.includes(merchant.weroSupport),
      )
      .forEach((merchant) => {
        if (!categoryMap.has(merchant.category)) {
          categoryMap.set(merchant.category, []);
        }
        categoryMap.get(merchant.category)!.push(merchant);
      });

    return categoryMap;
  }, [data.merchants, searchQuery, selectedStatuses]);

  // Category order for display
  const categoryOrder: Merchant["category"][] = [
    "fashion",
    "electronics",
    "food-delivery",
    "groceries",
    "travel",
    "entertainment",
    "services",
    "home-diy",
    "sports-outdoor",
    "health-beauty",
    "books-media",
    "marketplace",
    "charity-crowdfunding",
    "public-sector",
    "other",
  ];

  // Handle tab change and clear filters
  const handleViewChange = (view: string) => {
    setActiveView(view as ViewType);
    setSearchQuery("");
    setSelectedStatuses([]);
  };

  return (
    <div className="min-h-screen">
      <Header
        sourceRepository={sourceRepository}
        contributionGuidelines={contributionGuidelines}
        lastUpdated={data.lastUpdated}
      />

      <main className="container mx-auto px-4 py-8 space-y-8">
        <StatsOverview data={data} activeView={activeView} />

        <Tabs
          value={activeView}
          onValueChange={handleViewChange}
          className="space-y-6"
        >
          <TabsList className="grid w-full max-w-md grid-cols-2 h-10">
            <TabsTrigger value="banks" className="gap-2">
              <Landmark size={16} />
              Banks
            </TabsTrigger>
            <TabsTrigger value="merchants" className="gap-2">
              <Store size={16} />
              Online Shops
            </TabsTrigger>
          </TabsList>

          <div className="space-y-4">
            <FilterBar
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              activeView={activeView}
            />
            <Legend
              selectedStatuses={selectedStatuses}
              onStatusChange={setSelectedStatuses}
            />
          </div>

          <TabsContent value="banks" className="space-y-6">
            {filteredBanksByCountry.size === 0 ? (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <SearchX />
                  </EmptyMedia>
                  <EmptyTitle>No banks found</EmptyTitle>
                  <EmptyDescription>
                    No banks found matching your filters. You can help by adding
                    missing banks.
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <div className="flex gap-2">
                    <Button
                      onClick={() =>
                        openEditorDialog({
                          type: "bank",
                          action: "add",
                          submit:
                            session?.user.role === "admin"
                              ? "admin"
                              : "contribution",
                        })
                      }
                    >
                      <Plus />
                      Add missing bank
                    </Button>
                  </div>
                </EmptyContent>
              </Empty>
            ) : (
              [...filteredBanksByCountry]
                .sort(([a], [b]) => {
                  if (userCountry) {
                    if (a === userCountry) return -1;
                    if (b === userCountry) return 1;
                  }
                  return a.localeCompare(b);
                })
                .map(([code, banks]) => (
                  <BankCountrySection
                    key={code}
                    countryCode={code}
                    banks={banks}
                    defaultExpanded={code === userCountry}
                  />
                ))
            )}
          </TabsContent>

          <TabsContent value="merchants" className="space-y-6">
            {filteredMerchantsByCategory.size === 0 ? (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <SearchX />
                  </EmptyMedia>
                  <EmptyTitle>No online shops found</EmptyTitle>
                  <EmptyDescription>
                    No online shops found matching your filters. You can help by
                    adding missing shops.
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <div className="flex gap-2">
                    <Button
                      onClick={() =>
                        openEditorDialog({
                          type: "merchant",
                          action: "add",
                          submit:
                            session?.user.role === "admin"
                              ? "admin"
                              : "contribution",
                        })
                      }
                    >
                      <Plus />
                      Add missing shop
                    </Button>
                  </div>
                </EmptyContent>
              </Empty>
            ) : (
              categoryOrder
                .filter((category) => filteredMerchantsByCategory.has(category))
                .map((category) => (
                  <MerchantCategorySection
                    key={category}
                    category={category}
                    merchants={filteredMerchantsByCategory.get(category)!}
                  />
                ))
            )}
          </TabsContent>
        </Tabs>

        {/* Footer */}
        <footer className="border-t border-border pt-8 pb-4">
          <div className="flex flex-col items-center gap-4 text-center text-muted-foreground">
            <p className="text-sm max-w-2xl">
              This tracker is community-driven. Data is sourced from official
              announcements, verified user reports, and public sources. Help us
              keep it accurate by contributing to the project!
            </p>
            <div className="flex gap-4 text-xs">
              <a
                href={officialWeroWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-primary transition-colors"
              >
                Official Wero Website
              </a>
              <span>•</span>
              <a
                href={sourceRepository}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-primary transition-colors"
              >
                GitHub
              </a>
            </div>
            <p className="flex flex-wrap items-center justify-center gap-x-2 text-xs">
              <Rss size={12} />
              <span>Follow changes via</span>
              <a href="/atom" className="hover:text-primary transition-colors">
                Atom
              </a>
              <span>•</span>
              <a href="/rss" className="hover:text-primary transition-colors">
                RSS
              </a>
              <span>•</span>
              <a href="/json" className="hover:text-primary transition-colors">
                JSON Feed
              </a>
            </p>
            <p className="text-sm mt-8">
              Made with ❤️ by{" "}
              <a
                href={ownerGitHub}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-primary transition-colors"
              >
                Sharknoon
              </a>
            </p>
          </div>
        </footer>
      </main>
    </div>
  );
}
