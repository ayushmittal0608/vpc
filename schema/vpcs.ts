import {
  pgTable,
  uuid,
  varchar,
  boolean,
  timestamp,
} from "drizzle-orm/pg-core";

export const vpcs = pgTable("vpcs", {
  id: uuid("id").defaultRandom().primaryKey(),

  accountId: uuid("account_id").notNull(),
  regionId: uuid("region_id").notNull(),

  vpcId: varchar("vpc_id", { length: 30 }).notNull().unique(),
  name: varchar("name", { length: 255 }).notNull(),

  cidrBlock: varchar("cidr_block", { length: 50 }).notNull(),
  ipv6CidrBlock: varchar("ipv6_cidr_block", { length: 100 }),

  state: varchar("state", { length: 30 })
    .notNull()
    .default("PENDING"),

  isDefault: boolean("is_default").notNull().default(false),

  tenancy: varchar("tenancy", { length: 30 })
    .notNull()
    .default("DEFAULT"),

  dnsSupport: boolean("dns_support").notNull().default(true),
  dnsHostnames: boolean("dns_hostnames").notNull().default(false),

  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),

  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});