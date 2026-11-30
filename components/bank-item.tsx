"use client";

import { useSession } from "@/lib/session-context";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { StatusBadge, StatusDot } from "./status-badge";
import { NotesText } from "./notes-text";
import { InfoHoverCard } from "./info-hover-card";
import { ExternalLink, MoreVertical, Pencil, Trash2 } from "lucide-react";
import { cn } from "cn";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useEditor } from "@/lib/editor-context";
import { Bank, ECommerceFeature, eCommerceFeatures } from "@/db/schema/banks";
import { SupportStatus } from "@/db/schema/support";
import { eCommerceFeatureOptions } from "@/lib/constants";
import { redirect, usePathname, useSearchParams } from "next/navigation";
import { ContributionAction } from "@/db/schema/contributions";
import { resolveBank } from "@/lib/bank-helper";
import { RecencyBadge } from "./recency-badge";

interface BankItemProps {
  bank: Bank;
  countryCode: string;
}

export function Bankitem({ bank: unresolvedBank, countryCode }: BankItemProps) {
  const { openEditorDialog } = useEditor();
  const session = useSession();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const bank = resolveBank(unresolvedBank, countryCode);

  function handleEditOrDelete(type: Exclude<ContributionAction, "add">) {
    if (!session?.user) {
      const target = searchParams?.size
        ? `${pathname}?${searchParams}`
        : pathname;
      redirect(`/sign-in?redirect=${encodeURIComponent(target)}`);
    }

    openEditorDialog({
      type: "bank",
      action: type,
      entity: unresolvedBank,
      submit: session.user.role === "admin" ? "admin" : "contribution",
    });
  }

  return (
    <Card className="relative bg-transparent py-4 overflow-visible">
      <RecencyBadge
        createdAt={unresolvedBank.createdAt}
        updatedAt={unresolvedBank.updatedAt}
      />
      <CardHeader className="px-4">
        <div className="flex items-start gap-3 overflow-hidden">
          <Avatar className="size-10 after:rounded-lg">
            <AvatarImage
              src={bank.logoUrl}
              className="bg-white p-1 object-contain rounded-lg"
            />
            <AvatarFallback className="rounded-lg">
              {bank.name.substring(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0 grow self-center">
            <h3
              className="font-semibold text-foreground truncate"
              title={bank.name}
            >
              {bank.name}
            </h3>
            {bank.notes && <NotesText notes={bank.notes} />}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <StatusBadge status={bank.weroSupport} />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                  aria-label="More options"
                >
                  <MoreVertical size={16} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuItem asChild>
                  <a
                    href={bank.website}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink size={14} />
                    Open Website
                  </a>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleEditOrDelete("edit")}>
                  <Pencil size={14} />
                  {session?.user.role === "admin" ? "Edit" : "Suggest Edit"}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleEditOrDelete("delete")}>
                  <Trash2 size={14} />
                  {session?.user.role === "admin"
                    ? "Delete"
                    : "Suggest Deletion"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-4 space-y-4">
        {/* Features Grid */}
        <div className="space-y-2">
          <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Payment Features
          </h4>
          <div className="grid grid-cols-3 gap-2">
            <FeatureItem label="P2P" status={bank.p2pPaymentsSupport} />
            <FeatureItem
              label="eCommerce"
              status={bank.eCommercePaymentsSupport}
              info={
                bank.eCommerceFeatures.length > 0 && (
                  <ECommerceFeaturesInfo features={bank.eCommerceFeatures} />
                )
              }
            />
            <FeatureItem label="POS" status={bank.posPaymentsSupport} />
          </div>
        </div>

        {/* App Availability */}
        <div className="space-y-2">
          <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            App Availability
          </h4>
          <div className="grid grid-cols-2 gap-3">
            <AppBadge
              iconUrl="/icons/wero.svg"
              name="Wero"
              status={bank.standaloneAppSupport}
              link="https://app.weropay.eu/"
            />
            {bank.bankingApps.map((bankingApp) => (
              <AppBadge
                key={bankingApp.id}
                iconUrl={bankingApp.iconUrl}
                name={bankingApp.name}
                status={bankingApp.weroSupport}
                link={bankingApp.universalLink}
              />
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function FeatureItem({
  label,
  status,
  info,
}: {
  label: string;
  status: SupportStatus;
  info?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col justify-between items-center gap-1.5 rounded-lg bg-secondary/50 p-2">
      <span className="text-xs text-muted-foreground">{label}</span>
      {/* The info button sits next to the badge without moving it off-center */}
      <div className="relative">
        <StatusBadge status={status} compact />
        {info && (
          <div className="absolute left-[115%] top-1/2 -translate-y-1/2">
            {info}
          </div>
        )}
      </div>
    </div>
  );
}

function ECommerceFeaturesInfo({ features }: { features: ECommerceFeature[] }) {
  return (
    <InfoHoverCard ariaLabel="View eCommerce features">
      <h4 className="mb-2 text-xs font-medium text-muted-foreground uppercase tracking-wider">
        eCommerce Features
      </h4>
      <ul className="space-y-2">
        {eCommerceFeatures.map((feature) => {
          const {
            icon: Icon,
            label,
            description,
          } = eCommerceFeatureOptions[feature];
          return (
            <li key={feature} className="flex items-start gap-2">
              <div className="shrink-0 pt-0.5">
                <StatusBadge
                  status={
                    features.includes(feature) ? "supported" : "unsupported"
                  }
                  compact
                />
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-sm">
                  <Icon size={14} className="shrink-0" />
                  {label}
                </p>
                <p className="text-xs text-muted-foreground">{description}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </InfoHoverCard>
  );
}

function AppBadge({
  iconUrl,
  name,
  status,
  link,
}: {
  iconUrl: string;
  name: string;
  status: SupportStatus;
  link: string;
}) {
  return (
    <a
      className={cn(
        "flex items-center gap-2 rounded-lg px-3 py-2 text-sm flex-1 bg-secondary/50 text-muted-foreground hover:bg-secondary transition-colors",
      )}
      href={link}
      target="_blank"
      rel="noopener noreferrer"
    >
      <Avatar className="size-8 after:rounded-lg shrink-0">
        <AvatarImage
          src={iconUrl}
          className="bg-white object-contain rounded-lg"
        />
        <AvatarFallback className="rounded-lg">
          {name.substring(0, 2).toUpperCase()}
        </AvatarFallback>
      </Avatar>
      <span className="text-xs truncate">{name}</span>
      <StatusDot status={status} className="shrink-0" />
    </a>
  );
}
