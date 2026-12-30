import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

import { subnets } from "./subnets";
import { routeTables } from "./routeTables";

export const subnetRouteTableAssociations = pgTable(
  "subnet_route_table_associations",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    subnetId: uuid("subnet_id")
      .notNull()
      .references(() => subnets.id, { onDelete: "cascade" }),

    routeTableId: uuid("route_table_id")
      .notNull()
      .references(() => routeTables.id, { onDelete: "cascade" }),

    associationId: varchar("association_id", { length: 50 })
      .notNull()
      .unique(),

    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("subnet_route_table_subnet_unique")
      .on(table.subnetId),

    index("subnet_route_table_route_idx")
      .on(table.routeTableId),
  ]
);