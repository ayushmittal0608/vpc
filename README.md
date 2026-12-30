# AWS VPC Management — Database Schema

A PostgreSQL data model for representing and managing core Amazon Virtual Private Cloud (VPC) resources. The schema is designed for a cloud-management platform that needs to store VPCs, subnets, gateways, route tables, routes, network ACLs, and subnet associations.

> **Scope:** This README documents the 10 Drizzle ORM tables in this VPC schema. The AWS resource IDs and sample values below are illustrative and are not real AWS resources.

## Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Resource responsibilities](#resource-responsibilities)
- [Database tables](#database-tables)
- [Sample environment](#sample-environment)
- [Sample data](#sample-data)
- [Network traffic flow](#network-traffic-flow)
- [Provisioning sequence](#provisioning-sequence)
- [Important design rules](#important-design-rules)
- [Project structure](#project-structure)
- [Drizzle setup](#drizzle-setup)
- [Future enhancements](#future-enhancements)

## Overview

An Amazon VPC is a logically isolated virtual network in an AWS Region. This schema models the resources needed to define network boundaries, divide the network into subnets, connect it to the internet, route traffic, and apply subnet-level network filtering.

### Tables included

| # | Table | Responsibility |
|---:|---|---|
| 1 | `vpcs` | VPC configuration and lifecycle |
| 2 | `subnets` | Subnet CIDR blocks and Availability Zones |
| 3 | `internet_gateways` | Internet Gateway resources and VPC attachment |
| 4 | `nat_gateways` | NAT Gateway configuration and subnet placement |
| 5 | `route_tables` | Route table resources belonging to a VPC |
| 6 | `routes` | Destination-to-target routing rules |
| 7 | `network_acls` | Network ACL resources belonging to a VPC |
| 8 | `network_acl_entries` | Inbound and outbound ACL rules |
| 9 | `subnet_route_table_associations` | Explicit subnet-to-route-table associations |
| 10 | `subnet_network_acl_associations` | Subnet-to-network-ACL associations |

## Architecture

### High-level resource relationship

```mermaid
flowchart TD
    VPC[vpcs]
    VPC --> SUBNET[subnets]
    VPC --> IGW[internet_gateways]
    VPC --> NAT[nat_gateways]
    VPC --> RT[route_tables]
    VPC --> ACL[network_acls]

    SUBNET --> NAT
    RT --> ROUTE[routes]
    ACL --> ENTRY[network_acl_entries]

    SUBNET --> RTA[subnet_route_table_associations]
    RT --> RTA

    SUBNET --> NAA[subnet_network_acl_associations]
    ACL --> NAA
```

### Example network topology

The sample environment uses one VPC across two Availability Zones. Each AZ contains one public and one private subnet. Each private subnet is routed through a NAT Gateway in its own AZ for better Availability Zone isolation.

```mermaid
flowchart TB
    Internet((Internet))
    IGW[Internet Gateway]

    subgraph VPC["VPC: 10.0.0.0/16"]
      subgraph AZ1["ap-south-1a"]
        PUB1["Public subnet<br/>10.0.1.0/24"]
        NAT1["NAT Gateway 1"]
        PRIV1["Private subnet<br/>10.0.2.0/24"]
      end

      subgraph AZ2["ap-south-1b"]
        PUB2["Public subnet<br/>10.0.3.0/24"]
        NAT2["NAT Gateway 2"]
        PRIV2["Private subnet<br/>10.0.4.0/24"]
      end
    end

    Internet <--> IGW
    IGW <--> PUB1
    IGW <--> PUB2
    PRIV1 --> NAT1
    NAT1 --> PUB1
    PRIV2 --> NAT2
    NAT2 --> PUB2
```

**Public subnet:** A subnet is considered public when its associated route table has a route to an Internet Gateway. Enabling public IPv4 address assignment on launch is a separate subnet setting.

**Private subnet:** A private subnet normally has no direct route to an Internet Gateway. It may use a NAT Gateway for outbound internet access.

## Resource responsibilities

### 1. VPC

The VPC is the top-level network boundary. It owns the CIDR range and contains subnets, route tables, NAT Gateways, and network ACLs. An Internet Gateway is attached to a VPC, but can also exist in a detached state.

### 2. Subnets

Subnets divide the VPC CIDR range into smaller network ranges. Each subnet belongs to one VPC and one Availability Zone.

### 3. Internet Gateway

An Internet Gateway enables internet connectivity for resources in a VPC when the relevant route table and resource addressing are configured correctly. The gateway is created independently and then attached to a VPC.

### 4. NAT Gateway

A public NAT Gateway is placed in a public subnet and typically uses an Elastic IP. Private subnet route tables can direct internet-bound traffic to the NAT Gateway. For resilience, a common design deploys one NAT Gateway per AZ and routes each private subnet through the NAT Gateway in its own AZ.

### 5. Route table and routes

A route table contains routes. Each route maps a destination CIDR to a target such as `local`, an Internet Gateway, a NAT Gateway, a network interface, or another supported AWS target.

### 6. Network ACL and entries

A Network ACL is associated with one or more subnets. Its entries define inbound and outbound allow/deny rules. Network ACLs are **stateless**, so return traffic must be allowed by the appropriate rules in the opposite direction.

### 7. Association tables

Route-table and network-ACL associations have separate tables because they are independent AWS relationships and can change independently.

## Database tables

All tables use an internal UUID primary key for relational references. AWS resource identifiers such as `vpc-...`, `subnet-...`, and `rtb-...` are stored separately in resource-ID columns.

### `vpcs`

Stores the VPC configuration.

| Column | Type | Description |
|---|---|---|
| `id` | UUID | Internal primary key |
| `account_id` | UUID | Owning AWS account reference |
| `region_id` | UUID | AWS Region reference |
| `vpc_id` | VARCHAR(30) | AWS VPC ID; unique |
| `name` | VARCHAR(255) | Display name |
| `cidr_block` | VARCHAR(50) | Primary IPv4 CIDR |
| `ipv6_cidr_block` | VARCHAR(100) | Optional IPv6 CIDR |
| `state` | VARCHAR(30) | Lifecycle state |
| `is_default` | BOOLEAN | Whether it is the default VPC |
| `tenancy` | VARCHAR(30) | Default or dedicated tenancy |
| `dns_support` | BOOLEAN | DNS resolution setting |
| `dns_hostnames` | BOOLEAN | DNS hostnames setting |
| `created_at` | TIMESTAMPTZ | Creation timestamp |
| `updated_at` | TIMESTAMPTZ | Last update timestamp |

### `subnets`

Stores subnet CIDRs and placement details.

| Column | Type | Description |
|---|---|---|
| `id` | UUID | Internal primary key |
| `vpc_id` | UUID | FK to `vpcs.id` |
| `subnet_id` | VARCHAR(30) | AWS Subnet ID; unique |
| `name` | VARCHAR(255) | Display name |
| `cidr_block` | VARCHAR(50) | IPv4 CIDR |
| `ipv6_cidr_block` | VARCHAR(100) | Optional IPv6 CIDR |
| `availability_zone` | VARCHAR(50) | AZ name |
| `availability_zone_id` | VARCHAR(50) | AZ ID |
| `state` | VARCHAR(30) | Lifecycle state |
| `map_public_ip_on_launch` | BOOLEAN | Auto-assign public IPv4 setting |
| `available_ip_address_count` | INTEGER | Available IPv4 addresses |
| `created_at` | TIMESTAMPTZ | Creation timestamp |

### `internet_gateways`

Stores Internet Gateway resources. `vpc_id` is nullable to support a detached gateway.

| Column | Type | Description |
|---|---|---|
| `id` | UUID | Internal primary key |
| `account_id` | UUID | Owning AWS account reference |
| `vpc_id` | UUID | Nullable FK to `vpcs.id` |
| `internet_gateway_id` | VARCHAR(30) | AWS Internet Gateway ID; unique |
| `name` | VARCHAR(255) | Display name |
| `state` | VARCHAR(30) | Attachment/lifecycle state |
| `created_at` | TIMESTAMPTZ | Creation timestamp |

### `nat_gateways`

Stores NAT Gateway placement, connectivity, and address details.

| Column | Type | Description |
|---|---|---|
| `id` | UUID | Internal primary key |
| `vpc_id` | UUID | FK to `vpcs.id` |
| `subnet_id` | UUID | FK to `subnets.id` |
| `nat_gateway_id` | VARCHAR(30) | AWS NAT Gateway ID; unique |
| `name` | VARCHAR(255) | Display name |
| `connectivity_type` | VARCHAR(20) | `PUBLIC` or `PRIVATE` |
| `allocation_id` | VARCHAR(30) | Elastic IP allocation ID, when applicable |
| `public_ip` | VARCHAR(45) | Public IP, when applicable |
| `private_ip` | VARCHAR(45) | Private IP |
| `state` | VARCHAR(30) | Lifecycle state |
| `created_at` | TIMESTAMPTZ | Creation timestamp |

### `route_tables`

Stores route tables within a VPC.

| Column | Type | Description |
|---|---|---|
| `id` | UUID | Internal primary key |
| `vpc_id` | UUID | FK to `vpcs.id` |
| `route_table_id` | VARCHAR(30) | AWS Route Table ID; unique |
| `name` | VARCHAR(255) | Display name |
| `is_main` | BOOLEAN | Main route table flag |
| `state` | VARCHAR(30) | Lifecycle state |
| `created_at` | TIMESTAMPTZ | Creation timestamp |

### `routes`

Stores individual routing rules. Target columns are nullable because a route uses one target type at a time.

| Column | Type | Description |
|---|---|---|
| `id` | UUID | Internal primary key |
| `route_table_id` | UUID | FK to `route_tables.id` |
| `destination_cidr_block` | VARCHAR(50) | IPv4 destination |
| `destination_ipv6_cidr_block` | VARCHAR(100) | IPv6 destination |
| `gateway_id` | VARCHAR(50) | Gateway target or `local` |
| `nat_gateway_id` | VARCHAR(30) | AWS NAT Gateway ID |
| `network_interface_id` | VARCHAR(30) | AWS ENI target |
| `instance_id` | VARCHAR(30) | AWS instance target |
| `transit_gateway_id` | VARCHAR(30) | AWS Transit Gateway target |
| `state` | VARCHAR(30) | Route state |
| `origin` | VARCHAR(30) | Route origin |
| `created_at` | TIMESTAMPTZ | Creation timestamp |

### `network_acls`

Stores Network ACL resources.

| Column | Type | Description |
|---|---|---|
| `id` | UUID | Internal primary key |
| `vpc_id` | UUID | FK to `vpcs.id` |
| `network_acl_id` | VARCHAR(30) | AWS Network ACL ID; unique |
| `name` | VARCHAR(255) | Display name |
| `is_default` | BOOLEAN | Default ACL flag |
| `state` | VARCHAR(30) | Lifecycle state |
| `created_at` | TIMESTAMPTZ | Creation timestamp |

### `network_acl_entries`

Stores inbound and outbound rules.

| Column | Type | Description |
|---|---|---|
| `id` | UUID | Internal primary key |
| `network_acl_id` | UUID | FK to `network_acls.id` |
| `rule_number` | INTEGER | Rule priority number |
| `protocol` | INTEGER | IANA protocol number (`-1` means all) |
| `rule_action` | VARCHAR(10) | `ALLOW` or `DENY` |
| `egress` | BOOLEAN | `false` inbound; `true` outbound |
| `cidr_block` | VARCHAR(50) | IPv4 source/destination CIDR |
| `ipv6_cidr_block` | VARCHAR(100) | IPv6 source/destination CIDR |
| `port_range_from` | INTEGER | Starting port, where applicable |
| `port_range_to` | INTEGER | Ending port, where applicable |
| `created_at` | TIMESTAMPTZ | Creation timestamp |

### `subnet_route_table_associations`

Stores explicit subnet-to-route-table associations.

| Column | Type | Description |
|---|---|---|
| `id` | UUID | Internal primary key |
| `subnet_id` | UUID | FK to `subnets.id` |
| `route_table_id` | UUID | FK to `route_tables.id` |
| `association_id` | VARCHAR(50) | AWS association ID; unique |
| `created_at` | TIMESTAMPTZ | Creation timestamp |

### `subnet_network_acl_associations`

Stores subnet-to-Network-ACL associations.

| Column | Type | Description |
|---|---|---|
| `id` | UUID | Internal primary key |
| `subnet_id` | UUID | FK to `subnets.id` |
| `network_acl_id` | UUID | FK to `network_acls.id` |
| `association_id` | VARCHAR(50) | AWS association ID; unique |
| `created_at` | TIMESTAMPTZ | Creation timestamp |

## Sample environment

| Property | Sample value |
|---|---|
| AWS account | `123456789012` (illustrative) |
| Region | `ap-south-1` |
| VPC ID | `vpc-0a123456789` |
| VPC CIDR | `10.0.0.0/16` |
| Availability Zones | `ap-south-1a`, `ap-south-1b` |
| Public subnets | `10.0.1.0/24`, `10.0.3.0/24` |
| Private subnets | `10.0.2.0/24`, `10.0.4.0/24` |

### Subnet layout

| Subnet | AZ | CIDR | Role | Public IP on launch |
|---|---|---|---|---|
| `subnet-001` | `ap-south-1a` | `10.0.1.0/24` | Public | `true` |
| `subnet-002` | `ap-south-1a` | `10.0.2.0/24` | Private | `false` |
| `subnet-003` | `ap-south-1b` | `10.0.3.0/24` | Public | `true` |
| `subnet-004` | `ap-south-1b` | `10.0.4.0/24` | Private | `false` |

## Sample data

The following rows use shortened, readable internal UUID labels such as `vpc-uuid-001`. Replace them with valid UUID values when inserting into PostgreSQL. These examples show the logical relationships; they are not a ready-to-run SQL seed script.

### 1. `vpcs`

| id | vpc_id | name | cidr_block | state | is_default | tenancy |
|---|---|---|---|---|---|---|
| `vpc-uuid-001` | `vpc-0a123456789` | `production-vpc` | `10.0.0.0/16` | `AVAILABLE` | `false` | `DEFAULT` |

### 2. `subnets`

| id | vpc_id | subnet_id | name | cidr_block | availability_zone | map_public_ip_on_launch |
|---|---|---|---|---|---|---|
| `subnet-uuid-001` | `vpc-uuid-001` | `subnet-001` | `public-subnet-1a` | `10.0.1.0/24` | `ap-south-1a` | `true` |
| `subnet-uuid-002` | `vpc-uuid-001` | `subnet-002` | `private-subnet-1a` | `10.0.2.0/24` | `ap-south-1a` | `false` |
| `subnet-uuid-003` | `vpc-uuid-001` | `subnet-003` | `public-subnet-1b` | `10.0.3.0/24` | `ap-south-1b` | `true` |
| `subnet-uuid-004` | `vpc-uuid-001` | `subnet-004` | `private-subnet-1b` | `10.0.4.0/24` | `ap-south-1b` | `false` |

### 3. `internet_gateways`

| id | internet_gateway_id | name | vpc_id | state |
|---|---|---|---|---|
| `igw-uuid-001` | `igw-001` | `production-igw` | `vpc-uuid-001` | `ATTACHED` |

### 4. `nat_gateways`

| id | nat_gateway_id | name | vpc_id | subnet_id | connectivity_type | allocation_id | public_ip | private_ip | state |
|---|---|---|---|---|---|---|---|---|---|
| `nat-uuid-001` | `nat-001` | `nat-gateway-1a` | `vpc-uuid-001` | `subnet-uuid-001` | `PUBLIC` | `eipalloc-001` | `13.201.10.20` | `10.0.1.10` | `AVAILABLE` |
| `nat-uuid-002` | `nat-002` | `nat-gateway-1b` | `vpc-uuid-001` | `subnet-uuid-003` | `PUBLIC` | `eipalloc-002` | `13.201.10.21` | `10.0.3.10` | `AVAILABLE` |

### 5. `route_tables`

| id | route_table_id | name | vpc_id | is_main | state |
|---|---|---|---|---|---|
| `rt-uuid-001` | `rtb-001` | `public-route-table` | `vpc-uuid-001` | `false` | `ACTIVE` |
| `rt-uuid-002` | `rtb-002` | `private-route-table-1a` | `vpc-uuid-001` | `false` | `ACTIVE` |
| `rt-uuid-003` | `rtb-003` | `main-route-table` | `vpc-uuid-001` | `true` | `ACTIVE` |
| `rt-uuid-004` | `rtb-004` | `private-route-table-1b` | `vpc-uuid-001` | `false` | `ACTIVE` |

### 6. `routes`

| id | route_table_id | destination_cidr_block | gateway_id | nat_gateway_id | state | origin |
|---|---|---|---|---|---|---|
| `route-001` | `rt-uuid-001` | `10.0.0.0/16` | `local` | — | `ACTIVE` | `CreateRouteTable` |
| `route-002` | `rt-uuid-001` | `0.0.0.0/0` | `igw-001` | — | `ACTIVE` | `CreateRoute` |
| `route-003` | `rt-uuid-002` | `10.0.0.0/16` | `local` | — | `ACTIVE` | `CreateRouteTable` |
| `route-004` | `rt-uuid-002` | `0.0.0.0/0` | — | `nat-001` | `ACTIVE` | `CreateRoute` |
| `route-005` | `rt-uuid-003` | `10.0.0.0/16` | `local` | — | `ACTIVE` | `CreateRouteTable` |
| `route-006` | `rt-uuid-004` | `10.0.0.0/16` | `local` | — | `ACTIVE` | `CreateRouteTable` |
| `route-007` | `rt-uuid-004` | `0.0.0.0/0` | — | `nat-002` | `ACTIVE` | `CreateRoute` |

### 7. `network_acls`

| id | network_acl_id | name | vpc_id | is_default | state |
|---|---|---|---|---|---|
| `acl-uuid-001` | `acl-001` | `production-acl` | `vpc-uuid-001` | `false` | `ACTIVE` |
| `acl-uuid-002` | `acl-002` | `production-default-acl` | `vpc-uuid-001` | `true` | `ACTIVE` |

### 8. `network_acl_entries`

| id | network_acl_id | rule_number | protocol | rule_action | egress | cidr_block | port_range_from | port_range_to |
|---|---|---:|---:|---|---|---|---:|---:|
| `entry-001` | `acl-uuid-001` | 100 | 6 | `ALLOW` | `false` | `0.0.0.0/0` | 443 | 443 |
| `entry-002` | `acl-uuid-001` | 110 | 6 | `ALLOW` | `false` | `10.0.0.0/16` | 22 | 22 |
| `entry-003` | `acl-uuid-001` | 100 | -1 | `ALLOW` | `true` | `0.0.0.0/0` | — | — |
| `entry-004` | `acl-uuid-002` | 100 | -1 | `ALLOW` | `false` | `0.0.0.0/0` | — | — |
| `entry-005` | `acl-uuid-002` | 100 | -1 | `ALLOW` | `true` | `0.0.0.0/0` | — | — |

Protocol examples: `-1` = all protocols, `6` = TCP, `17` = UDP, `1` = ICMP. The sample ACL entries are illustrative only and are **not a complete production security policy**. A stateless ACL needs suitable return-traffic rules, including ephemeral ports where required.

### 9. `subnet_route_table_associations`

| id | subnet_id | route_table_id | association_id |
|---|---|---|---|
| `rta-uuid-001` | `subnet-uuid-001` | `rt-uuid-001` | `rtbassoc-001` |
| `rta-uuid-002` | `subnet-uuid-002` | `rt-uuid-002` | `rtbassoc-002` |
| `rta-uuid-003` | `subnet-uuid-003` | `rt-uuid-001` | `rtbassoc-003` |
| `rta-uuid-004` | `subnet-uuid-004` | `rt-uuid-004` | `rtbassoc-004` |

### 10. `subnet_network_acl_associations`

| id | subnet_id | network_acl_id | association_id |
|---|---|---|---|
| `naa-uuid-001` | `subnet-uuid-001` | `acl-uuid-001` | `aclassoc-001` |
| `naa-uuid-002` | `subnet-uuid-002` | `acl-uuid-001` | `aclassoc-002` |
| `naa-uuid-003` | `subnet-uuid-003` | `acl-uuid-001` | `aclassoc-003` |
| `naa-uuid-004` | `subnet-uuid-004` | `acl-uuid-001` | `aclassoc-004` |

> **Sample consistency note:** The sample uses one public route table for both public subnets and separate private route tables for the two AZs. The main route table is shown with its local route. The association rows represent explicit subnet associations; AWS's implicit association to a VPC's main route table needs special handling in a full AWS synchronization implementation.

## Network traffic flow

### Public subnet outbound traffic

1. A resource in a public subnet sends traffic to an external destination.
2. The subnet's associated route table matches `0.0.0.0/0`.
3. The route target is the VPC's Internet Gateway.
4. The resource also needs a public IPv4 address or another suitable public addressing configuration.

### Private subnet outbound traffic

1. A resource in a private subnet sends traffic to an external destination.
2. The private subnet's route table matches `0.0.0.0/0`.
3. The route target is the NAT Gateway in the public subnet.
4. The NAT Gateway forwards traffic through the Internet Gateway.
5. The external destination sees the NAT Gateway's public IP as the source address.

Inbound connections initiated from the internet are not normally routed through a public NAT Gateway to private instances.

## Provisioning sequence

A practical setup sequence for the sample topology is:

1. Create the VPC and configure its CIDR and DNS options.
2. Create the four subnets across two Availability Zones.
3. Create an Internet Gateway and attach it to the VPC.
4. Allocate Elastic IP addresses for public NAT Gateways.
5. Create one NAT Gateway in each public subnet.
6. Create public and private route tables.
7. Add the VPC `local` route and the appropriate default routes:
   - Public route table: `0.0.0.0/0` → Internet Gateway.
   - Private route table in AZ 1a: `0.0.0.0/0` → NAT Gateway in AZ 1a.
   - Private route table in AZ 1b: `0.0.0.0/0` → NAT Gateway in AZ 1b.
8. Associate each subnet with its intended route table.
9. Create or configure Network ACLs and their inbound/outbound entries.
10. Associate the Network ACL with the required subnets.
11. Persist the resulting AWS resource IDs, states, and association IDs in the database.

AWS creates a main route table and a default Network ACL when a VPC is created. A synchronization service should discover and store these default resources rather than assuming they do not exist.

## Important design rules

- **Internal IDs vs AWS IDs:** Use UUID primary keys for database joins. Keep AWS resource IDs in separate columns.
- **Account and Region:** The `account_id` and `region_id` fields are UUID references in this model. Add foreign keys when the account and region schemas are available.
- **VPC ownership:** A subnet, route table, and Network ACL must belong to the same VPC when associated. Validate this in application logic or enforce it with composite constraints/triggers.
- **NAT placement:** The NAT Gateway's subnet must belong to the same VPC as the NAT Gateway. Validate this invariant.
- **Route target:** A route should have exactly one destination (IPv4 or IPv6) and exactly one target. The current nullable target columns should be protected by application validation or database check constraints.
- **ACL uniqueness:** Rule number must be unique per Network ACL and direction. The schema's unique index on `(network_acl_id, rule_number, egress)` supports this.
- **ACL protocol and ports:** Port ranges apply to relevant protocols. ICMP type/code fields may be added for more complete protocol-specific modeling.
- **Association cardinality:** A subnet has one current explicit route-table association and one current Network ACL association. The schema uses unique indexes on `subnet_id` for both association tables.
- **Main route table:** AWS can implicitly associate a subnet with the VPC's main route table. A full-fidelity model should distinguish explicit associations from implicit main-table behavior.
- **Lifecycle states:** AWS operations are asynchronous. Store states such as `PENDING`, `AVAILABLE`, `DELETING`, or `FAILED` based on the AWS API response and refresh them through synchronization.
- **Timestamps:** `defaultNow()` sets the initial timestamp. `updated_at` will not automatically change on updates unless application code or a database trigger updates it.
- **CIDR validation:** Validate CIDR syntax and overlap rules before sending create requests to AWS.

## Project structure

```text
src/
└── db/
    └── schema/
        └── vpc/
            ├── vpcs.ts
            ├── subnets.ts
            ├── internetGateways.ts
            ├── natGateways.ts
            ├── routeTables.ts
            ├── routes.ts
            ├── networkAcls.ts
            ├── networkAclEntries.ts
            ├── subnetRouteTableAssociations.ts
            ├── subnetNetworkAclAssociations.ts
            └── index.ts
```

The `index.ts` barrel file exports all VPC schema definitions.

## Drizzle setup

Install the required packages if they are not already present:

```bash
npm install drizzle-orm pg
npm install -D drizzle-kit
```

Example `drizzle.config.ts`:

```typescript
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/db/schema/vpc/*.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
```

Generate and apply migrations:

```bash
npx drizzle-kit generate
npx drizzle-kit migrate
```

If the project has a shared Drizzle config for multiple schema folders, include the VPC schema in that existing configuration rather than replacing it with a VPC-only glob.

## Future enhancements

The current schema is a practical foundational model. Possible additions for broader AWS coverage include:

- VPC peering connections and routes to peer VPCs.
- Egress-only Internet Gateways.
- Transit Gateway attachments and route targets.
- VPC endpoints and endpoint route targets.
- IPv6 route and subnet association coverage.
- Elastic IP allocation and association tables.
- NAT Gateway address records for all supported address configurations.
- Route and resource tags in a normalized tags table.
- Security Groups, rules, and ENI associations (separate from Network ACLs).
- Flow Logs and log destinations.
- Explicit association history and resource event/audit tables.
- AWS account/Region foreign keys and synchronization metadata.

## Key AWS networking distinction

**Network ACLs and Security Groups are not interchangeable.**

- Network ACLs apply at the subnet boundary and are stateless.
- Security Groups apply to supported network interfaces/resources and are stateful.

This repository section models VPC networking and Network ACLs. Security Groups should be modeled as a separate resource group.

---