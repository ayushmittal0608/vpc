import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

import { routeTables } from "./routeTables";

export const routes = pgTable(
  "routes",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    routeTableId: uuid("route_table_id")
      .notNull()
      .references(() => routeTables.id, { onDelete: "cascade" }),

    destinationCidrBlock: varchar("destination_cidr_block", {
      length: 50,
    }),

    destinationIpv6CidrBlock: varchar("destination_ipv6_cidr_block", {
      length: 100,
    }),

    // AWS target identifier: igw-..., local, etc.
    gatewayId: varchar("gateway_id", { length: 50 }),

    natGatewayId: varchar("nat_gateway_id", { length: 30 }),

    networkInterfaceId: varchar("network_interface_id", { length: 30 }),

    instanceId: varchar("instance_id", { length: 30 }),

    transitGatewayId: varchar("transit_gateway_id", { length: 30 }),

    state: varchar("state", { length: 30 })
      .notNull()
      .default("ACTIVE"),

    origin: varchar("origin", { length: 30 })
      .notNull(),

    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("routes_route_table_id_idx").on(table.routeTableId),
  ]
);