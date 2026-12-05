import {
  pgTable,
  uuid,
  integer,
  varchar,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const students = pgTable("students", {
  id: uuid("id").defaultRandom().primaryKey(),

  serialNo: integer("serial_no"),

  prn: varchar("prn", { length: 30 })
    .notNull()
    .unique(),

  name: varchar("name", { length: 150 })
    .notNull(),

  courseName: varchar("course_name", { length: 150 })
    .notNull(),

  mobileNo: varchar("mobile_no", { length: 20 }),

  address: text("address"),

  qrToken: varchar("qr_token", { length: 64 })
    .notNull()
    .unique(),

  createdAt: timestamp("created_at", {
    withTimezone: true,
  })
    .defaultNow()
    .notNull(),

  updatedAt: timestamp("updated_at", {
    withTimezone: true,
  })
    .defaultNow()
    .notNull(),
});
