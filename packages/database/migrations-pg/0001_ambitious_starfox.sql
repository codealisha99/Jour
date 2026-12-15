CREATE TABLE "storage_usage" (
	"id" text PRIMARY KEY NOT NULL,
	"used_bytes" bigint DEFAULT 0 NOT NULL,
	"reserved_bytes" bigint DEFAULT 0 NOT NULL,
	"file_count" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "storage_usage_used_nonneg" CHECK ("storage_usage"."used_bytes" >= 0),
	CONSTRAINT "storage_usage_reserved_nonneg" CHECK ("storage_usage"."reserved_bytes" >= 0),
	CONSTRAINT "storage_usage_count_nonneg" CHECK ("storage_usage"."file_count" >= 0)
);
--> statement-breakpoint
CREATE TABLE "upload_reservations" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"date" date NOT NULL,
	"section_id" text,
	"object_key" text NOT NULL,
	"original_filename" text NOT NULL,
	"mime_type" text NOT NULL,
	"reserved_bytes" bigint NOT NULL,
	"media_type" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "upload_reservations_object_key_unique" UNIQUE("object_key")
);
--> statement-breakpoint
ALTER TABLE "upload_reservations" ADD CONSTRAINT "upload_reservations_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "upload_reservations" ADD CONSTRAINT "upload_reservations_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "upload_reservations_status_exp_idx" ON "upload_reservations" USING btree ("status","expires_at");--> statement-breakpoint
CREATE INDEX "upload_reservations_user_status_idx" ON "upload_reservations" USING btree ("user_id","status");