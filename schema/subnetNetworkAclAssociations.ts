import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

import { subnets } from "./subnets";
import { networkAcls } from "./networkAcls";

export const subnetNetworkAclAssociations = pgTable(
  "subnet_network_acl_associations",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    subnetId: uuid("subnet_id")
      .notNull()
      .references(() => subnets.id, { onDelete: "cascade" }),

    networkAclId: uuid("network_acl_id")
      .notNull()
      .references(() => networkAcls.id, { onDelete: "cascade" }),

    associationId: varchar("association_id", { length: 50 })
      .notNull()
      .unique(),

    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("subnet_network_acl_subnet_unique")
      .on(table.subnetId),

    index("subnet_network_acl_acl_idx")
      .on(table.networkAclId),
  ]
);