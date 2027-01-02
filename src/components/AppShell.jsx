import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Camera, Clapperboard, Library, Moon, Radio, Settings, Sun } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { isAndroidApp } from "@/lib/nativeApp";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import UpdateButton from "@/components/UpdateButton";

const NAV = [
  { to: "/", label: "Accueil", icon: Clapperboard, exact: true },
  { to: "/sessions", label: "Sessions", icon: Radio },
  { to: "/camera", label: "Caméra", icon: Camera },
  { to: "/library", label: "Bibliothèque", icon: Library },
  { to: "/settings", label: "Réglages", icon: Settings },
];

const ROOTS = {
  accueil: "/",
  sessions: "/sessions",
  camera: "/camera",
  library: "/library",
  settings: "/settings",
};

function isActive(pathname, item) {
  if (item.exact) return pathname === "/";
  return pathname === item.to || pathname.startsWith(`${item.to}/`);
}

function tabOf(pathname) {
  if (pathname.startsWith("/studio") || pathname.startsWith("/sessions")) return "sessions";
  if (pathname.startsWith("/camera")) return "camera";
  if (pathname.startsWith("/library")) return "library";
  if (pathname.startsWith("/settings")) return "settings";
  return "accueil";
}

function BrandMark({ compact = false }) {
  return (
    <Link to="/" className="flex items-center gap-3">
      <img
        src="/brand/multicam-studio-logo.webp"
        alt="MULTICAM STUDIO"
        className="h-9 w-9 rounded-lg border border-border/70 object-cover"
      />
      {!compact && (
        <span className="leading-none">
          <span className="block font-display text-[17px] font-semibold uppercase tracking-[0.14em]">
            Multicam
          </span>
          <span className="block font-display text-[11px] uppercase tracking-[0.34em] text-muted-foreground">
            Studio
          </span>
        </span>
      )}
    </Link>
  );
}

function ThemeToggle({ className }) {
  const { theme, toggle } = useTheme();
  const Icon = theme === "dark" ? Sun : Moon;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Changer de thème"
      className={cn(
        "grid h-11 w-11 place-items-center rounded-lg border border-border/80 text-muted-foreground transition-colors hover:text-foreground",
        className,
      )}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

export default function AppShell({ children }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const reduceMotion = useReducedMotion();
  const [native, setNative] = useState(false);
  const stacksRef = useRef({});

  useEffect(() => {
    setNative(isAndroidApp());
  }, []);

  const visibleNav = native ? NAV.filter((item) => item.to === "/camera") : NAV;
  const tab = tabOf(pathname);
  const fullBleed = pathname.startsWith("/studio") || /^\/camera\/./.test(pathname);

  useEffect(() => {
    const stack = stacksRef.current[tab] ?? [ROOTS[tab]];
    if (stack[stack.length - 1] === pathname) return;
    const seen = stack.lastIndexOf(pathname);
    stacksRef.current[tab] = seen >= 0 ? stack.slice(0, seen + 1) : [...stack, pathname];
  }, [pathname, tab]);

  const goTab = useCallback(
    (to) => {
      const key = tabOf(to);
      if (!native) {
        navigate({ to });
        return;
      }
      if (key === tab) {
        stacksRef.current[key] = [ROOTS[key]];
        navigate({ to: ROOTS[key] });
        return;
      }
      const stack = stacksRef.current[key] ?? [];
      navigate({ to: stack[stack.length - 1] ?? ROOTS[key] });
    },
    [navigate, native, tab],
  );

  const onTabClick = (event, to) => {
    if (!native) return;
    event.preventDefault();
    goTab(to);
  };

  if (fullBleed) return <>{children}</>;

  const initials = (user?.full_name || user?.email || "M")
    .split(/[\s@]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  const animated = native && !reduceMotion;

  const content = animated ? (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pathname}
        initial={{ x: 28, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: -18, opacity: 0 }}
        transition={{ duration: 0.24, ease: "easeOut" }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  ) : (
    children
  );

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col border-r border-border/70 bg-card/60 px-4 py-6 backdrop-blur lg:flex">
        <BrandMark />
        <nav className="mt-9 flex flex-1 flex-col gap-1">
          {visibleNav.map((item) => {
            const active = isActive(pathname, item);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
                  active
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                )}
              >
                <Icon className="h-4 w-4" />
                <span className="font-medium">{item.label}</span>
                {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-onair" />}
              </Link>
            );
          })}
        </nav>
        <div className="mt-4 rounded-xl border border-border/70 p-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-accent font-display text-xs font-semibold uppercase">
              {initials || "M"}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium">{user?.full_name || "Invité"}</p>
              <p className="truncate text-[11px] text-muted-foreground">
                {user?.email || "Sans compte"}
              </p>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="label-xs">Thème</span>
            <div className="flex items-center gap-2">
              <UpdateButton compact />
              <ThemeToggle />
            </div>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[248px]">
        <header
          className={cn(
            "sticky top-0 z-30 flex items-center justify-between border-b border-border/70 bg-background/85 px-4 py-3 backdrop-blur lg:hidden",
            native && "pt-[max(12px,env(safe-area-inset-top))]",
          )}
        >
          <BrandMark compact />
          <div className="flex items-center gap-2">
            <span className="rounded-md border border-border/70 px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Studio
            </span>
            <UpdateButton compact />
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] px-4 pb-28 pt-5 lg:px-8 lg:pb-16 lg:pt-9">
          {content}
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-card/95 pb-[max(6px,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <div className={cn("grid", native ? "grid-cols-1" : "grid-cols-5")}>
          {visibleNav.map((item) => {
            const active = isActive(pathname, item);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={(event) => onTabClick(event, item.to)}
                className={cn(
                  "flex min-h-11 flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium transition-colors",
                  active ? "text-foreground" : "text-muted-foreground",
                )}
              >
                <Icon className={cn("h-[18px] w-[18px]", active && "text-onair")} />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}