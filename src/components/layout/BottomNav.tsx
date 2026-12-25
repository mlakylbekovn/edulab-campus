"use client";
import { Award, BookOpen, Bot, Building2, Home, User, Users, CalendarDays, LayoutDashboard } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n/client";
import type { TKey } from "@/lib/i18n/translate";

type Item = { href: string; label: TKey; icon: typeof Home; match: string[]; wide?: boolean };

/** `wide` items are shown in the desktop rail only; on a phone they are one tap away on the home page. */
const learnerItems: Item[] = [
  { href: "/home", label: "nav.home", icon: Home, match: ["/home"] },
  { href: "/catalog", label: "nav.search", icon: BookOpen, match: ["/catalog", "/courses", "/lessons", "/lab"] },
  { href: "/campus", label: "nav.campus", icon: Building2, match: ["/campus"], wide: true },
  { href: "/tutor", label: "nav.tutor", icon: Bot, match: ["/tutor"] },
  { href: "/achievements", label: "nav.achievements", icon: Award, match: ["/achievements"] },
  { href: "/profile", label: "nav.profile", icon: User, match: ["/profile", "/classes"] },
];

const teacherItems: Item[] = [
  { href: "/teacher", label: "nav.teacherHome", icon: LayoutDashboard, match: ["/teacher"] },
  { href: "/teacher/courses", label: "nav.myCourses", icon: BookOpen, match: ["/teacher/courses", "/teacher/lessons"] },
  { href: "/teacher/classes", label: "nav.groups", icon: Users, match: ["/teacher/classes"] },
  { href: "/teacher/schedule", label: "nav.schedule", icon: CalendarDays, match: ["/teacher/schedule"] },
  { href: "/profile", label: "nav.profile", icon: User, match: ["/profile"] },
];

export function BottomNav() {
  const { t } = useT();
  const pathname = usePathname();
  const teacher = pathname.startsWith("/teacher");
  const items = teacher ? teacherItems : learnerItems;
  const isActive = (match: string[]) =>
    match.some((m) => {
      if (m === "/teacher") return pathname === "/teacher";
      return pathname === m || pathname.startsWith(m + "/");
    });
  return (
    <nav aria-label={t("nav.main")} className="app-nav">
      <ul>
        {items.map(({ href, label, icon: Icon, match, wide }) => {
          const active = isActive(match);
          return (
            <li key={href} className={wide ? "only-wide" : undefined}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
              >
                <span className="ico">
                  <Icon aria-hidden="true" size={21} />
                </span>
                <span>{t(label)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
