import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import type { Contract } from "./contract.d";
import contractJson from "./contract.json" with { type: "json" };

function connect() {
  return postgres({
    contract: contractFromJson<Contract>(contractJson),
    url: process.env.DATABASE_URL,
    poolOptions: { max: 5 },
  });
}

// On `globalThis`, or every hot reload would open new connections.
const shared = globalThis as { admakerDb?: ReturnType<typeof connect> };

/** The one database client. It connects on the first query. */
export const db = shared.admakerDb ?? connect();
if (process.env.NODE_ENV !== "production") shared.admakerDb = db;

/** What `db.transaction` hands to its callback, for helpers that run inside one. */
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
