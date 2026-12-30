import {
  pgTable,
  uuid,
  varchar,
  boolean,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

import { vpcs } from "./vpcs";

export const routeTables = pgTable(
  "route_tables",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    vpcId: uuid("vpc_id")
      .notNull()
      .references(() => vpcs.id, { onDelete: "cascade" }),

    routeTableId: varchar("route_table_id", { length: 30 })
      .notNull()
      .unique(),

    name: varchar("name", { length: 255 }).notNull(),

    isMain: boolean("is_main").notNull().default(false),

    state: varchar("state", { length: 30 })
      .notNull()
      .default("ACTIVE"),

    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("route_tables_vpc_id_idx").on(table.vpcId),
  ]
);