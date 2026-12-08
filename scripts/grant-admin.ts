/**
 * Grants the admin role to an EXISTING account (register it normally first).
 * No passwords are created or printed. Usage: npm run admin:grant -- someone@example.org
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();
import { eq } from "drizzle-orm";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("usage: npm run admin:grant -- <email of an existing account>");
  const { db, schema } = await import("../src/lib/db");
  const [u] = await db.select().from(schema.user).where(eq(schema.user.email, email)).limit(1);
  if (!u) throw new Error("no account with this email — register it in the app first");
  await db.insert(schema.userRoles).values({ userId: u.id, role: "admin" }).onConflictDoNothing();
  await db.insert(schema.auditLogs).values({ actorId: null, action: "admin.grant.cli", targetType: "user", targetId: u.id });
  console.log("admin role granted");
}
main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
