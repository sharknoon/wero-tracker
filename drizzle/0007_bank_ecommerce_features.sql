ALTER TABLE "banks" ADD COLUMN "e_commerce_features" json DEFAULT '{"default":[]}'::json NOT NULL;--> statement-breakpoint
UPDATE "contributions"
SET "data" = jsonb_set("data"::jsonb, '{eCommerceFeatures}', '{"default":[]}'::jsonb)::json
WHERE "type" = 'bank' AND NOT ("data"::jsonb ? 'eCommerceFeatures');--> statement-breakpoint
UPDATE "contributions"
SET "previous_data" = jsonb_set("previous_data"::jsonb, '{eCommerceFeatures}', '{"default":[]}'::jsonb)::json
WHERE "type" = 'bank' AND "previous_data" IS NOT NULL AND NOT ("previous_data"::jsonb ? 'eCommerceFeatures');
