ALTER TABLE "merchants" ALTER COLUMN "wero_support" SET DATA TYPE text;--> statement-breakpoint
UPDATE "merchants" SET "wero_support" = regexp_replace("wero_support", '^(supported|announced)-via-.+$', '\1');--> statement-breakpoint
DROP TYPE "public"."support_statuses";--> statement-breakpoint
CREATE TYPE "public"."support_statuses" AS ENUM('supported', 'announced', 'unsupported', 'unknown');--> statement-breakpoint
ALTER TABLE "merchants" ALTER COLUMN "wero_support" SET DATA TYPE "public"."support_statuses" USING "wero_support"::"public"."support_statuses";--> statement-breakpoint
UPDATE "banks" SET
  "p2p_payments_support" = regexp_replace("p2p_payments_support"::text, '"(supported|announced)-via-(bizum|bancomat|mb-way|vipps|mobilepay|blik|iris)"', '"\1"', 'g')::json,
  "e_commerce_payments_support" = regexp_replace("e_commerce_payments_support"::text, '"(supported|announced)-via-(bizum|bancomat|mb-way|vipps|mobilepay|blik|iris)"', '"\1"', 'g')::json,
  "pos_payments_support" = regexp_replace("pos_payments_support"::text, '"(supported|announced)-via-(bizum|bancomat|mb-way|vipps|mobilepay|blik|iris)"', '"\1"', 'g')::json,
  "standalone_app_support" = regexp_replace("standalone_app_support"::text, '"(supported|announced)-via-(bizum|bancomat|mb-way|vipps|mobilepay|blik|iris)"', '"\1"', 'g')::json,
  "banking_apps" = regexp_replace("banking_apps"::text, '"(supported|announced)-via-(bizum|bancomat|mb-way|vipps|mobilepay|blik|iris)"', '"\1"', 'g')::json;--> statement-breakpoint
UPDATE "contributions" SET
  "data" = regexp_replace("data"::text, '"(supported|announced)-via-(bizum|bancomat|mb-way|vipps|mobilepay|blik|iris)"', '"\1"', 'g')::json,
  "previous_data" = regexp_replace("previous_data"::text, '"(supported|announced)-via-(bizum|bancomat|mb-way|vipps|mobilepay|blik|iris)"', '"\1"', 'g')::json;
