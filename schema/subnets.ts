import {
  pgTable,
  uuid,
  varchar,
  boolean,
  integer,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

import { vpcs } from "./vpcs";

export const subnets = pgTable(
  "subnets",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    vpcId: uuid("vpc_id")
      .notNull()
      .references(() => vpcs.id, { onDelete: "cascade" }),

    subnetId: varchar("subnet_id", { length: 30 })
      .notNull()
      .unique(),

    name: varchar("name", { length: 255 }).notNull(),

    cidrBlock: varchar("cidr_block", { length: 50 }).notNull(),
    ipv6CidrBlock: varchar("ipv6_cidr_block", { length: 100 }),

    availabilityZone: varchar("availability_zone", { length: 50 })
      .notNull(),

    availabilityZoneId: varchar("availability_zone_id", { length: 50 }),

    state: varchar("state", { length: 30 })
      .notNull()
      .default("PENDING"),

    mapPublicIpOnLaunch: boolean("map_public_ip_on_launch")
      .notNull()
      .default(false),

    availableIpAddressCount: integer("available_ip_address_count"),

    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("subnets_vpc_id_idx").on(table.vpcId),
  ]
);