import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { DeliveryPrefs } from "@/lib/ai/rules";

/** Only the delivery settings the tutor needs — never the full profile. */
export async function getDeliveryPrefs(userId: string): Promise<DeliveryPrefs> {
  const [[lp], [ap]] = await Promise.all([
    db
      .select({ level: schema.learnerProfiles.level, learnerType: schema.learnerProfiles.learnerType, grade: schema.learnerProfiles.grade })
      .from(schema.learnerProfiles)
      .where(eq(schema.learnerProfiles.userId, userId))
      .limit(1),
    db.select({ prefs: schema.accessibilityPreferences.prefs }).from(schema.accessibilityPreferences).where(eq(schema.accessibilityPreferences.userId, userId)).limit(1),
  ]);
  const p = (ap?.prefs ?? {}) as Record<string, unknown>;
  return {
    level: lp?.level ?? "standard",
    learnerType: lp?.learnerType ?? "school",
    grade: lp?.grade ?? null,
    stepByStep: p.stepByStep === true,
    easyReading: p.easyReading === true,
  };
}
