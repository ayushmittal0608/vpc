import {
  pgTable,
  uuid,
  varchar,
  boolean,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

import { vpcs } from "./vpcs";

export const networkAcls = pgTable(
  "network_acls",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    vpcId: uuid("vpc_id")
      .notNull()
      .references(() => vpcs.id, { onDelete: "cascade" }),

    networkAclId: varchar("network_acl_id", { length: 30 })
      .notNull()
      .unique(),

    name: varchar("name", { length: 255 }).notNull(),

    isDefault: boolean("is_default").notNull().default(false),

    state: varchar("state", { length: 30 })
      .notNull()
      .default("ACTIVE"),

    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("network_acls_vpc_id_idx").on(table.vpcId),
  ]
);