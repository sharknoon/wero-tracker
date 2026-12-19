import type { ECommerceFeature } from "@/db/schema/banks";
import type { Merchant } from "@/db/schema/merchants";
import type { SupportStatus } from "@/db/schema/support";
import {
  type LucideIcon,
  CircleCheck,
  CircleQuestionMark,
  CircleX,
  Clock,
  MousePointerClick,
  Repeat,
  ShoppingCart,
  Truck,
  Users,
} from "lucide-react";

// The default size of a contributions page
export const CONTRIBUTIONS_PAGE_SIZE = 20;

// List of all eu countries + EuroPA countries (+ NO)
export const countries: string[] = [
  "AT",
  "BE",
  "BG",
  "HR",
  "CY",
  "CZ",
  "DK",
  "EE",
  "FI",
  "FR",
  "DE",
  "GR",
  "HU",
  "IE",
  "IT",
  "LV",
  "LT",
  "LU",
  "MT",
  "NL",
  "NO",
  "PL",
  "PT",
  "RO",
  "SK",
  "SI",
  "ES",
  "SE",
];

// All available support statuses
export const supportStatusOptions: {
  [S in SupportStatus]: {
    status: S;
    label: string;
    icon: LucideIcon;
    colorCSSVar: string;
  };
} = {
  supported: {
    status: "supported",
    label: "Supported",
    icon: CircleCheck,
    colorCSSVar: "--status-supported",
  },
  announced: {
    status: "announced",
    label: "Announced",
    icon: Clock,
    colorCSSVar: "--status-announced",
  },
  unsupported: {
    status: "unsupported",
    label: "Unsupported",
    icon: CircleX,
    colorCSSVar: "--status-unsupported",
  },
  unknown: {
    status: "unknown",
    label: "Unknown",
    icon: CircleQuestionMark,
    colorCSSVar: "--status-unknown",
  },
};

// Extra eCommerce use cases, shown below the regular eCommerce support
export const eCommerceFeatureOptions: Record<
  ECommerceFeature,
  { icon: React.ElementType; label: string; description: string }
> = {
  SingleImmediatePayments: {
    icon: ShoppingCart,
    label: "Single payment",
    description:
      "The regular checkout: approve in the app and the money is transferred immediately, e.g. purchasing goods online.",
  },
  EventDependentPayments: {
    icon: Truck,
    label: "Pay on delivery",
    description:
      "The payment is approved at checkout, but only captured once an event happens, e.g. shipping or delivery.",
  },
  SubscriptionPayments: {
    icon: Repeat,
    label: "Subscriptions",
    description:
      "Recurring payments: approve a mandate once in the app, the merchant charges you weekly, monthly or yearly, e.g. for a gym membership.",
  },
  ConsumerPresentFuturePaymentPayments: {
    icon: MousePointerClick,
    label: "Future payments",
    description:
      "Later checkouts reuse a consent you gave the merchant before, e.g. for one-click payments.",
  },
  C2CPayments: {
    icon: Users,
    label: "C2C payment requests",
    description:
      "Pay a payment request from another person (e.g. Tikkie) through the checkout. Not the same as Wero P2P.",
  },
};

// Merchant category options
export const merchantCategoryOptions: {
  emoji: string;
  color: string;
  value: Merchant["category"];
  label: string;
}[] = [
  {
    emoji: "👗",
    color: "bg-pink-500/10 text-pink-500",
    value: "fashion",
    label: "Fashion & Apparel",
  },
  {
    emoji: "📱",
    color: "bg-blue-500/10 text-blue-500",
    value: "electronics",
    label: "Electronics",
  },
  {
    emoji: "🍕",
    color: "bg-orange-500/10 text-orange-500",
    value: "food-delivery",
    label: "Food Delivery",
  },
  {
    emoji: "🛒",
    color: "bg-green-500/10 text-green-500",
    value: "groceries",
    label: "Groceries",
  },
  {
    emoji: "✈️",
    color: "bg-purple-500/10 text-purple-500",
    value: "travel",
    label: "Travel & Booking",
  },
  {
    emoji: "🎬",
    color: "bg-yellow-500/10 text-yellow-500",
    value: "entertainment",
    label: "Entertainment",
  },
  {
    emoji: "🔧",
    color: "bg-cyan-500/10 text-cyan-500",
    value: "services",
    label: "Services",
  },
  {
    emoji: "🏠",
    color: "bg-amber-500/10 text-amber-500",
    value: "home-diy",
    label: "Home & DIY",
  },
  {
    emoji: "🚴",
    color: "bg-lime-500/10 text-lime-500",
    value: "sports-outdoor",
    label: "Sports & Outdoor",
  },
  {
    emoji: "🧴",
    color: "bg-rose-500/10 text-rose-500",
    value: "health-beauty",
    label: "Health & Beauty",
  },
  {
    emoji: "📚",
    color: "bg-teal-500/10 text-teal-500",
    value: "books-media",
    label: "Books & Media",
  },
  {
    emoji: "🏬",
    color: "bg-violet-500/10 text-violet-500",
    value: "marketplace",
    label: "Marketplaces",
  },
  {
    emoji: "❤️",
    color: "bg-red-500/10 text-red-500",
    value: "charity-crowdfunding",
    label: "Charity & Crowdfunding",
  },
  {
    emoji: "🏛️",
    color: "bg-indigo-500/10 text-indigo-500",
    value: "public-sector",
    label: "Public Sector",
  },
  {
    emoji: "📦",
    color: "bg-gray-500/10 text-gray-500",
    value: "other",
    label: "Other",
  },
];
