import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

import { vpcs } from "./vpcs";

export const internetGateways = pgTable(
  "internet_gateways",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    accountId: uuid("account_id").notNull(),

    vpcId: uuid("vpc_id")
      .references(() => vpcs.id, { onDelete: "set null" }),

    internetGatewayId: varchar("internet_gateway_id", { length: 30 })
      .notNull()
      .unique(),

    name: varchar("name", { length: 255 }).notNull(),

    state: varchar("state", { length: 30 })
      .notNull()
      .default("DETACHED"),

    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("internet_gateways_vpc_id_idx").on(table.vpcId),
  ]
);