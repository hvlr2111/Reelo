import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Bell,
  ChevronDown,
  House,
  LogOut,
  Plus,
  Search,
  Settings,
  UserRound,
} from "lucide-react";
import { useCallback } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { toast } from "sonner";
import { GradientAvatar } from "@/components/GradientAvatar";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/context/useAuth";
import { cn } from "@/lib/utils";
import { VideoPlaybackProvider } from "@/components/VideoPlaybackProvider";
import { NotificationBell } from "@/components/NotificationBell";
import { useNotificationSocket } from "@/hooks/useNotificationSocket";
import { SearchNavItem } from "@/components/SearchNavItem";

const navigation = [
  { to: "/", label: "Home", icon: House, end: true },
  { to: "/search", label: "Search", icon: Search },
  { to: "/create", label: "Create", icon: Plus },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/profile", label: "Profile", icon: UserRound },
] as const;

function NavigationLinks({ mobile = false }: { mobile?: boolean }) {
  const { user } = useAuth();

  return (
    <>
      {navigation.map(({ to, label, icon: Icon, ...item }) => {
        if (label === "Search" && !mobile) {
          return <SearchNavItem key={to} />;
        }
        if (label === "Notifications") {
          return (
            <NotificationBell bottomNav={mobile} key={to} mobile={mobile} />
          );
        }
        const destination =
          label === "Profile" && user
            ? `/u/${encodeURIComponent(user.username)}`
            : to;

        return (
          <NavLink
            aria-label={mobile ? label : undefined}
            className={({ isActive }) =>
              mobile
                ? cn(
                    "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-muted-foreground transition-colors",
                    label === "Create"
                      ? "mx-1 size-12 flex-none rounded-full bg-brand-gradient button-brand-gradient text-white shadow-md"
                      : isActive
                        ? "text-primary"
                        : "hover:bg-muted hover:text-foreground",
                  )
                : cn(
                    "flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition-colors duration-200",
                    isActive
                      ? "bg-accent font-semibold text-accent-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )
            }
            end={"end" in item ? item.end : false}
            key={to}
            to={destination}
          >
            <Icon aria-hidden="true" className={mobile ? "size-5" : "size-5"} />
            {mobile ? (
              <span className="sr-only">{label}</span>
            ) : (
              <span>{label}</span>
            )}
          </NavLink>
        );
      })}
    </>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const username = user?.username ?? "creator";
  const name = user?.username ?? "Reelo creator";

  const handleLogout = useCallback(async () => {
    try {
      await logout();
      toast.success("You’re signed out.");
      navigate("/login", { replace: true });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to log out.",
      );
    }
  }, [logout, navigate]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          className="h-auto w-full justify-start rounded-xl px-2 py-2 text-left"
          variant="ghost"
        >
          <GradientAvatar
            className="mr-1"
            name={name}
            size="sm"
            src={user?.avatarUrl}
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-foreground">
              {name}
            </span>
            <span className="block truncate text-xs text-muted-foreground">
              @{username}
            </span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className="size-4 text-muted-foreground"
          />
          <span className="sr-only">Open account menu</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem asChild>
          <Link
            to={user ? `/u/${encodeURIComponent(user.username)}` : "/profile"}
          >
            <UserRound aria-hidden="true" className="size-4" />
            Profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/settings">
            <Settings aria-hidden="true" className="size-4" />
            Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void handleLogout()}>
          <LogOut aria-hidden="true" className="size-4" />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MobileHeader() {
  return (
    <header className="glass sticky top-0 z-30 flex h-16 items-center justify-between border-x-0 border-t-0 px-4 lg:hidden">
      <Link aria-label="Reelo home" className="rounded-md" to="/">
        <Logo className="text-xl" />
      </Link>
      <div className="flex items-center gap-1">
        <NotificationBell mobile />
        <ThemeToggle />
      </div>
    </header>
  );
}

function DesktopSidebar() {
  return (
    <aside className="glass fixed inset-y-0 left-0 z-40 hidden w-[260px] flex-col border-b-0 border-r border-r-border p-4 lg:flex">
      <Link
        aria-label="Reelo home"
        className="mb-9 mt-2 inline-flex px-2"
        to="/"
      >
        <Logo className="text-2xl" />
      </Link>
      <nav aria-label="Main navigation" className="flex flex-col gap-1">
        <NavigationLinks />
      </nav>
      <Button asChild className="mt-5 w-full" size="lg">
        <Link to="/create">
          <Plus aria-hidden="true" />
          Create
        </Link>
      </Button>
      <div className="mt-auto space-y-3 border-t border-border pt-4">
        <div className="flex items-center justify-between px-1">
          <span className="text-sm font-medium text-muted-foreground">
            Appearance
          </span>
          <ThemeToggle />
        </div>
        <UserMenu />
      </div>
    </aside>
  );
}

function MobileBottomNavigation() {
  return (
    <nav
      aria-label="Mobile navigation"
      className="mobile-bottom-nav glass fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-x-0 border-b-0 border-t border-t-border px-2 pt-2 lg:hidden"
    >
      <NavigationLinks mobile />
    </nav>
  );
}

function AppLayoutContent() {
  useNotificationSocket();
  const { pathname } = useLocation();
  const prefersReducedMotion = useReducedMotion();
  const initial = prefersReducedMotion ? false : { opacity: 0, y: 8 };
  const transition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.24, ease: "easeOut" as const };

  return (
    <div className="min-h-svh bg-background text-foreground transition-colors duration-200">
      <DesktopSidebar />
      <div className="lg:pl-[260px]">
        <MobileHeader />
        <main className="mx-auto min-h-[calc(100svh-4rem)] w-full max-w-xl px-4 pt-6 pb-[calc(6.25rem+env(safe-area-inset-bottom))] sm:px-6 lg:min-h-svh lg:py-10">
          <AnimatePresence initial={false} mode="wait">
            <motion.div
              animate={{ opacity: 1, y: 0 }}
              initial={initial}
              key={pathname}
              transition={transition}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      <MobileBottomNavigation />
    </div>
  );
}

export function AppLayout() {
  return (
    <VideoPlaybackProvider>
      <AppLayoutContent />
    </VideoPlaybackProvider>
  );
}
