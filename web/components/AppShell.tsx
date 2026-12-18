"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CalendarRange,
  IdCard,
  LayoutDashboard,
  Search,
  Trophy,
  Users,
} from "lucide-react";
import { MeasureSwitcher } from "@/components/MeasureProvider";
import StudentPicker from "@/components/StudentPicker";
import ThemeToggle from "@/components/ThemeToggle";
import type { ActiveStudent } from "@/lib/types";

type NavItem = {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  isActive: (pathname: string) => boolean;
};

const NAV_ITEMS: NavItem[] = [
  {
    label: "Overview",
    href: "/",
    icon: LayoutDashboard,
    isActive: (p) => p === "/",
  },
  {
    label: "Toppers",
    href: "/toppers",
    icon: Trophy,
    isActive: (p) => p.startsWith("/toppers"),
  },
  {
    label: "Semesters",
    href: "/semesters",
    icon: CalendarRange,
    isActive: (p) => p.startsWith("/semesters"),
  },
  {
    label: "Subjects",
    href: "/subjects",
    icon: BookOpen,
    isActive: (p) => p.startsWith("/subjects"),
  },
  {
    label: "Cohorts",
    href: "/cohorts",
    icon: Users,
    isActive: (p) => p.startsWith("/cohorts"),
  },
  {
    label: "Student Record",
    href: "/students",
    icon: IdCard,
    isActive: (p) => p.startsWith("/students"),
  },
];

function BrandMark() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="4"
        y="3.5"
        width="16"
        height="17"
        rx="2.5"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path
        d="M8 8.5h8M8 12h8M8 15.5h5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <circle cx="16.2" cy="15.7" r="1.4" fill="currentColor" />
    </svg>
  );
}

type AppShellProps = {
  students: ActiveStudent[];
  children: ReactNode;
};

export default function AppShell({ students, children }: AppShellProps) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [focusSignal, setFocusSignal] = useState(0);
  const focusTimer = useRef<number | null>(null);
  const railRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 960px)");
    const sync = () => {
      setIsMobile(media.matches);
      if (!media.matches) setDrawerOpen(false);
    };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!(drawerOpen && isMobile)) return;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const getFocusable = () => {
      const rail = railRef.current;
      if (!rail) return [] as HTMLElement[];
      return Array.from(
        rail.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.getClientRects().length > 0);
    };

    const focusTimerId = window.setTimeout(() => {
      const rail = railRef.current;
      if (!rail || rail.contains(document.activeElement)) return;
      getFocusable()[0]?.focus();
    }, 0);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setDrawerOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const rail = railRef.current;
      if (!rail) return;
      const focusable = getFocusable();
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !rail.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (active === last || !rail.contains(active))
      ) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.clearTimeout(focusTimerId);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [drawerOpen, isMobile]);

  useEffect(() => {
    return () => {
      if (focusTimer.current) window.clearTimeout(focusTimer.current);
    };
  }, []);

  const openSearch = () => {
    setDrawerOpen(true);
    if (focusTimer.current) window.clearTimeout(focusTimer.current);
    focusTimer.current = window.setTimeout(() => {
      setFocusSignal((value) => value + 1);
    }, 230);
  };

  const railExpanded = isMobile ? drawerOpen : sidebarOpen;
  const toggleLabel = isMobile
    ? drawerOpen
      ? "Close navigation"
      : "Open navigation"
    : sidebarOpen
      ? "Collapse sidebar"
      : "Open sidebar";

  const toggleNavigation = () => {
    if (isMobile) setDrawerOpen((value) => !value);
    else setSidebarOpen((value) => !value);
  };

  return (
    <div
      className="app-shell"
      data-sidebar={sidebarOpen ? "open" : "collapsed"}
    >
      <button
        type="button"
        className="drawer-backdrop"
        data-open={drawerOpen}
        aria-label="Dismiss navigation overlay"
        aria-hidden={!drawerOpen}
        tabIndex={drawerOpen ? 0 : -1}
        onClick={() => setDrawerOpen(false)}
      />

      <aside
        className="rail"
        ref={railRef}
        data-open={drawerOpen}
        data-collapsed={!sidebarOpen}
        aria-label="Primary"
      >
        <div className="brand">
          <button
            type="button"
            className="brand-toggle"
            aria-label={toggleLabel}
            title={toggleLabel}
            aria-expanded={railExpanded}
            onClick={toggleNavigation}
          >
            <BrandMark />
          </button>
          <div className="brand-copy">
            <div className="brand-name">JNTU Dashboard</div>
            <div className="brand-sub">B.Tech IT · R20 results</div>
          </div>
        </div>

        <div className="drawer-picker">
          <StudentPicker
            students={students}
            focusSignal={focusSignal}
            onNavigate={() => setDrawerOpen(false)}
          />
        </div>

        <nav className="rail-nav" aria-label="Sections">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.isActive(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                className="nav-link"
                title={item.label}
                aria-current={active ? "page" : undefined}
                onClick={() => setDrawerOpen(false)}
              >
                <Icon size={17} strokeWidth={1.85} aria-hidden="true" />
                <span className="nav-label">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="main-column">
        <header className="mobile-bar">
          <button
            type="button"
            className="brand-toggle"
            aria-label="Open navigation"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
          >
            <BrandMark />
          </button>
          <div className="mobile-brand">
            <strong>JNTU Dashboard</strong>
            <span>B.Tech IT · R20 results</span>
          </div>
          <div className="mobile-actions">
            {isMobile ? <MeasureSwitcher compact /> : null}
            <ThemeToggle />
            <button
              type="button"
              className="icon-btn"
              aria-label="Search student records"
              onClick={openSearch}
            >
              <Search size={18} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </header>

        <header className="topbar">
          <div className="topbar-tools">
            <StudentPicker students={students} />
            {!isMobile ? <MeasureSwitcher /> : null}
            <ThemeToggle />
          </div>
        </header>

        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}
