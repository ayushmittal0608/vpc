import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

import { vpcs } from "./vpcs";
import { subnets } from "./subnets";

export const natGateways = pgTable(
  "nat_gateways",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    vpcId: uuid("vpc_id")
      .notNull()
      .references(() => vpcs.id, { onDelete: "cascade" }),

    subnetId: uuid("subnet_id")
      .notNull()
      .references(() => subnets.id, { onDelete: "restrict" }),

    natGatewayId: varchar("nat_gateway_id", { length: 30 })
      .notNull()
      .unique(),

    name: varchar("name", { length: 255 }).notNull(),

    connectivityType: varchar("connectivity_type", { length: 20 })
      .notNull()
      .default("PUBLIC"),

    allocationId: varchar("allocation_id", { length: 30 }),

    publicIp: varchar("public_ip", { length: 45 }),
    privateIp: varchar("private_ip", { length: 45 }),

    state: varchar("state", { length: 30 })
      .notNull()
      .default("PENDING"),

    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("nat_gateways_vpc_id_idx").on(table.vpcId),
    index("nat_gateways_subnet_id_idx").on(table.subnetId),
  ]
);