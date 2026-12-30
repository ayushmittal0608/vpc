import {
  pgTable,
  uuid,
  varchar,
  integer,
  boolean,
  timestamp,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

import { networkAcls } from "./networkAcls";

export const networkAclEntries = pgTable(
  "network_acl_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    networkAclId: uuid("network_acl_id")
      .notNull()
      .references(() => networkAcls.id, { onDelete: "cascade" }),

    ruleNumber: integer("rule_number").notNull(),

    // -1 = ALL, 6 = TCP, 17 = UDP, 1 = ICMP
    protocol: integer("protocol").notNull(),

    ruleAction: varchar("rule_action", { length: 10 })
      .notNull(),

    // false = inbound, true = outbound
    egress: boolean("egress").notNull().default(false),

    cidrBlock: varchar("cidr_block", { length: 50 }),

    ipv6CidrBlock: varchar("ipv6_cidr_block", { length: 100 }),

    portRangeFrom: integer("port_range_from"),

    portRangeTo: integer("port_range_to"),

    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("network_acl_entries_rule_unique")
      .on(table.networkAclId, table.ruleNumber, table.egress),

    index("network_acl_entries_acl_id_idx")
      .on(table.networkAclId),
  ]
);