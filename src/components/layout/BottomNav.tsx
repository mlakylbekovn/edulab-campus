"use client";
import { Award, BookOpen, Bot, Home, Search, User, Users, CalendarDays, LayoutDashboard } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n/client";
import type { TKey } from "@/lib/i18n/translate";

const learnerItems: { href: string; label: TKey; icon: typeof Home; match: string[] }[] = [
  { href: "/home", label: "nav.home", icon: Home, match: ["/home"] },
  { href: "/catalog", label: "nav.search", icon: Search, match: ["/catalog", "/courses", "/lessons", "/lab", "/campus"] },
  { href: "/tutor", label: "nav.tutor", icon: Bot, match: ["/tutor"] },
  { href: "/achievements", label: "nav.achievements", icon: Award, match: ["/achievements"] },
  { href: "/profile", label: "nav.profile", icon: User, match: ["/profile", "/classes"] },
];

const teacherItems: typeof learnerItems = [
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
    <nav aria-label={t("nav.main")} className="bottom-nav glass border-t border-border">
      <ul className="mx-auto flex max-w-3xl flex-wrap justify-around">
        {items.map(({ href, label, icon: Icon, match }) => {
          const active = isActive(match);
          return (
            <li key={href} className="min-w-[4.5rem] flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-center text-xs font-semibold leading-tight ${
                  active ? "text-accent" : "text-muted"
                }`}
              >
                <Icon aria-hidden="true" size={22} />
                <span>{t(label)}</span>
                {active && <span aria-hidden="true" className="mt-0.5 h-1 w-6 rounded-full bg-accent" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
