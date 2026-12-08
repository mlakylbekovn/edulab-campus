import { cookies } from "next/headers";
import { DISPLAY_COOKIE, parseDisplay } from "@/lib/display";
import { DisplaySettings } from "./DisplaySettings";

export async function DisplaySettingsButton() {
  const prefs = parseDisplay((await cookies()).get(DISPLAY_COOKIE)?.value);
  return <DisplaySettings initial={prefs} />;
}
