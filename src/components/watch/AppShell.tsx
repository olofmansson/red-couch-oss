import { useLastList } from "@/hooks/use-last-list";
import { Link, Outlet, useLocation } from "@tanstack/react-router";
import { useEffect } from "react";
import { Clapperboard, Film, LibraryBig, LogOut, Settings, Star, Tv, UserRound } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSignOut } from "@/hooks/use-sign-out";
import { LayoutGroup } from "framer-motion";
import { useLists, useMe, type Profile } from "@/lib/data";
import { cn } from "@/lib/utils";

export function applyTheme(theme: string) {
  try {
    localStorage.setItem("wl-theme", theme);
  } catch {
    /* ignore */
  }
  const dark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

function ThemeSync() {
  const { data: me } = useMe();
  useEffect(() => {
    if (!me) return;
    applyTheme(me.theme);
    if (me.theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => applyTheme("system");
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [me]);
  return null;
}

const nav = [
  { to: "/movies", label: "Movies", icon: Film },
  { to: "/series", label: "Series", icon: Tv },
  { to: "/lists", label: "Lists", icon: LibraryBig },
] as const;

function ProfileMenu({ me, active }: { me: Profile | undefined; active: boolean }) {
  const signOut = useSignOut();
  const name = me?.display_name || me?.email || "Account";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex min-h-12 w-full items-center gap-3 rounded-xl px-2 text-left transition-colors md:justify-center lg:justify-start",
          active ? "bg-primary text-primary-foreground" : "hover:bg-accent",
        )}
        title="Account and settings"
        aria-label="Account and settings"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-mustard font-display text-base font-bold text-espresso">
          {name.charAt(0).toUpperCase()}
        </span>
        <span className="hidden min-w-0 flex-1 lg:block">
          <span className="block truncate text-sm font-medium">{name}</span>
          {me?.email && <span className={cn("block truncate text-xs", active ? "text-primary-foreground/80" : "text-muted-foreground")}>{me.email}</span>}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <p className="truncate text-sm font-semibold">{name}</p>
          {me?.email && <p className="truncate text-xs text-muted-foreground">{me.email}</p>}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/settings" className="min-h-10"><Settings className="mr-2 h-4 w-4" /> Settings</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut()} className="min-h-10 text-tomato focus:text-tomato">
          <LogOut className="mr-2 h-4 w-4" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell() {
  const { pathname } = useLocation();
  const { data: lists } = useLists();
  const { data: me } = useMe();
  const onTitles = pathname.startsWith("/movies") || pathname.startsWith("/series");
  const tab = pathname.startsWith("/series") ? "/series" : "/movies";
  const { search } = useLocation();
  const urlList = onTitles ? (search as { list?: string }).list : undefined;
  const lastList = useLastList();
  const keepList = urlList ?? lastList;
  const listSearch = (to: string) => (to === "/movies" || to === "/series" ? { list: keepList } : undefined);

  return (
    <LayoutGroup>
      <ThemeSync />
      <div className="min-h-screen md:flex">
        {/* Sidebar: icons on tablet, full on desktop */}
        <aside className="glass sticky top-0 z-30 hidden h-screen shrink-0 flex-col rounded-none border-y-0 border-l-0 md:flex md:w-20 lg:w-64">
          <div className="flex items-center gap-3 px-5 py-6">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tomato text-cream">
              <Clapperboard className="h-5 w-5" />
            </span>
            <span className="hidden font-display text-2xl font-black lg:inline">Red Couch</span>
          </div>
          <nav className="flex flex-col gap-1 px-3">
            {nav.map((n) => {
              const active = pathname.startsWith(n.to);
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  search={listSearch(n.to) as never}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors md:justify-center lg:justify-start",
                    active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                  title={n.label}
                >
                  <n.icon className="h-5 w-5 shrink-0" />
                  <span className="hidden lg:inline">{n.label}</span>
                </Link>
              );
            })}
          </nav>
          {lists && lists.length > 0 && (
            <div className="mt-8 hidden px-3 lg:block">
              <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Your lists</p>
              {lists.map((l) => (
                <Link
                  key={l.id}
                  to={onTitles ? tab : "/movies"}
                  search={{ list: l.id }}
                  className="flex min-h-10 items-center justify-between rounded-lg px-3 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate">{l.name}</span>
                    {me?.default_list_id === l.id && <Star className="h-3.5 w-3.5 shrink-0 fill-mustard text-mustard" aria-label="Default" />}
                  </span>
                  {l.list_members.length > 1 && <span className="text-xs">Shared</span>}
                </Link>
              ))}
            </div>
          )}
          <div className="mt-auto px-3 pb-5 pt-4">
            <ProfileMenu me={me} active={pathname.startsWith("/settings")} />
          </div>
        </aside>

        <main className="min-w-0 flex-1 pb-28 md:pb-0">
          <Outlet />
        </main>

        {/* Phone bottom bar */}
        <nav className="glass-bar fixed inset-x-4 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex justify-around rounded-full px-2 py-1.5 md:hidden">
          {[
            { to: "/movies", label: "Movies", icon: Film },
            { to: "/series", label: "Series", icon: Tv },
            { to: "/lists", label: "Lists", icon: LibraryBig },
            { to: "/settings", label: "Profile", icon: UserRound },
          ].map((n) => {
            const active = pathname.startsWith(n.to);
            return (
              <Link
                key={n.to}
                to={n.to}
                search={listSearch(n.to) as never}
                className={cn(
                  "flex min-h-12 min-w-16 flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
                  active ? "text-primary" : "text-foreground",
                )}
              >
                <span className={cn("flex h-8 w-14 items-center justify-center rounded-full transition-colors", active && "bg-primary/25")}><n.icon className="h-6 w-6" /></span>
                {n.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </LayoutGroup>
  );
}
