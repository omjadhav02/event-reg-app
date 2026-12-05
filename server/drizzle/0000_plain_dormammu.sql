CREATE TABLE "students" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"serial_no" integer,
	"prn" varchar(30) NOT NULL,
	"name" varchar(150) NOT NULL,
	"course_name" varchar(150) NOT NULL,
	"mobile_no" varchar(20),
	"address" text,
	"qr_token" varchar(64) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "students_prn_unique" UNIQUE("prn"),
	CONSTRAINT "students_qr_token_unique" UNIQUE("qr_token")
);
