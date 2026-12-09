import { rememberList } from "@/hooks/use-last-list";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpDown, ChevronDown, Plus, Search, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useListTitles, useLists, useMe, useServices, useUpdateListTitle, type ListTitle } from "@/lib/data";
import { isWatched, matchesView, pickActiveList, type View, type Grade, type TitleType } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { spring, TitleCardBand } from "./bits";
import { TitleTable } from "./TitleTable";
import { TitleCards } from "./TitleCards";
import { TitleDetail } from "./TitleDetail";
import { AddTitleDialog } from "./AddTitleDialog";
import { Filters, emptyFilters, type FilterState } from "./Filters";

export type SortKey = "title" | "year" | "imdb" | "rt" | "added" | "grade";
const SORTS: { id: SortKey; label: string }[] = [
  { id: "added", label: "Date added" },
  { id: "title", label: "Title" },
  { id: "year", label: "Year" },
  { id: "imdb", label: "IMDb" },
  { id: "rt", label: "Rotten Tomatoes" },
  { id: "grade", label: "Grade" },
];
const gradeRank: Record<Grade, number> = { bad: 1, ok: 2, good: 3 };

export function TitlesPage({ type, listParam }: { type: TitleType; listParam?: string | undefined }) {
  const navigate = useNavigate();
  const bp = useBreakpoint();
  const { data: lists, isLoading: listsLoading } = useLists();
  const { data: me } = useMe();
  useServices();

  const list = pickActiveList(lists, listParam, me?.default_list_id);
  useEffect(() => rememberList(list?.id), [list?.id]);

  const { data: rows, isLoading } = useListTitles(list?.id);
  const update = useUpdateListTitle(list?.id ?? "none");

  const [view, setView] = useState<View>("todo");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortKey>("added");
  const [filters, setFilters] = useState<FilterState>(emptyFilters);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [filterSheet, setFilterSheet] = useState(false);
  useEffect(() => {
    if (type === "movie" && view === "watching") setView("todo");
  }, [type, view]);

  const ofType = useMemo(() => (rows ?? []).filter((r) => r.titles.type === type), [rows, type]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const out = ofType.filter((r) => {
      if (!matchesView(r, type, view)) return false;
      if (needle && !r.titles.title.toLowerCase().includes(needle)) return false;
      if (filters.genres.length && !filters.genres.some((g) => r.titles.genres.includes(g))) return false;
      if (filters.service && r.service !== filters.service) return false;
      if (filters.cast && !r.titles.cast_full.concat(r.titles.cast_top3).includes(filters.cast)) return false;
      if (filters.grade) {
        if (filters.grade === "none" ? r.grade : r.grade !== filters.grade) return false;
      }
      return true;
    });
    const cmp: Record<SortKey, (a: ListTitle, b: ListTitle) => number> = {
      title: (a, b) => a.titles.title.localeCompare(b.titles.title),
      year: (a, b) => (b.titles.year ?? 0) - (a.titles.year ?? 0),
      imdb: (a, b) => (b.titles.imdb_rating ?? -1) - (a.titles.imdb_rating ?? -1),
      rt: (a, b) => (b.titles.rt_score ?? -1) - (a.titles.rt_score ?? -1),
      added: (a, b) => b.added_at.localeCompare(a.added_at),
      grade: (a, b) => (b.grade ? gradeRank[b.grade] : 0) - (a.grade ? gradeRank[a.grade] : 0),
    };
    out.sort(cmp[sort]);
    if (view === "all") out.sort((a, b) => Number(isWatched(a, type)) - Number(isWatched(b, type)));
    return out;
  }, [ofType, q, view, filters, sort, type]);

  const open = ofType.find((r) => r.id === openId) ?? null;
  const hidden = me?.hidden_columns?.[type === "movie" ? "movies" : "series"] ?? [];
  const activeFilters = filters.genres.length + (filters.service ? 1 : 0) + (filters.cast ? 1 : 0) + (filters.grade ? 1 : 0);

  function toggleWatched(r: ListTitle) {
    const next = !r.watched;
    update.mutate({ id: r.id, patch: { watched: next, watched_at: next ? new Date().toISOString() : null } });
    toast(next ? `Marked “${r.titles.title}” watched` : `Marked “${r.titles.title}” not watched`, {
      action: {
        label: "Undo",
        onClick: () => update.mutate({ id: r.id, patch: { watched: r.watched, watched_at: r.watched_at } }),
      },
    });
  }

  const label = type === "movie" ? "Movies" : "Series";

  return (
    <div className="relative">
      <div className="relative mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-10 lg:pt-10">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-primary">{label}</p>
            <ListSwitcher
              lists={lists ?? []}
              currentId={list?.id}
              onPick={(id) => navigate({ to: type === "movie" ? "/movies" : "/series", search: { list: id } })}
            />
          </div>
          <Button onClick={() => setAdding(true)} className="h-11 rounded-full px-5" disabled={!list}>
            <Plus className="mr-1 h-4 w-4" /> Add {type === "movie" ? "movie" : "series"}
          </Button>
        </header>

        {/* Toolbar */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Segmented value={view} onChange={setView} type={type} />
          <div className="relative min-w-0 basis-full sm:basis-auto sm:flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search titles" className="h-11 rounded-full pl-9" />
          </div>
          {bp === "phone" ? (
            <Button variant="outline" className="h-11 rounded-full" onClick={() => setFilterSheet(true)}>
              <SlidersHorizontal className="mr-1 h-4 w-4" /> Filter{activeFilters ? ` · ${activeFilters}` : ""}
            </Button>
          ) : (
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="h-11 rounded-full">
                  <SlidersHorizontal className="mr-1 h-4 w-4" /> Filters{activeFilters ? ` · ${activeFilters}` : ""}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-80 rounded-2xl">
                <Filters rows={ofType} value={filters} onChange={setFilters} />
              </PopoverContent>
            </Popover>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="h-11 rounded-full">
                <ArrowUpDown className="mr-1 h-4 w-4" />
                <span className="hidden sm:inline">{SORTS.find((s) => s.id === sort)?.label}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-48 rounded-2xl p-1.5">
              <DropdownMenuRadioGroup value={sort} onValueChange={(v) => setSort(v as SortKey)}>
                {SORTS.map((s) => (
                  <DropdownMenuRadioItem key={s.id} value={s.id} className="min-h-11">
                    {s.label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={`${list?.id}-${view}-${type}`}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={spring}
            className="mt-6"
          >
            {isLoading || listsLoading ? (
              <SkeletonRows />
            ) : visible.length === 0 ? (
              <EmptyState type={type} view={view} filtered={!!q || activeFilters > 0} onAdd={() => setAdding(true)} />
            ) : bp === "phone" ? (
              <TitleCards rows={visible} type={type} onOpen={setOpenId} onToggleWatched={toggleWatched} />
            ) : (
              <TitleTable
                rows={visible}
                type={type}
                hidden={hidden}
                condensed={bp === "tablet"}
                onOpen={setOpenId}
                onToggleWatched={toggleWatched}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {list && (
        <>
          <TitleDetail item={open} listId={list.id} onClose={() => setOpenId(null)} />
          <AddTitleDialog open={adding} onOpenChange={setAdding} type={type} lists={lists ?? []} defaultListId={list.id} />
        </>
      )}

      <Drawer open={filterSheet} onOpenChange={setFilterSheet}>
        <DrawerContent className="safe-bottom">
          <DrawerHeader>
            <DrawerTitle>Filter</DrawerTitle>
          </DrawerHeader>
          <div className="max-h-[70vh] overflow-y-auto px-4 pb-4">
            <Filters rows={ofType} value={filters} onChange={setFilters} />
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}

function ListSwitcher({
  lists,
  currentId,
  onPick,
}: {
  lists: { id: string; name: string; list_members: unknown[] }[];
  currentId: string | undefined;
  onPick: (id: string) => void;
}) {
  const current = lists.find((l) => l.id === currentId);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="group mt-1 flex min-h-11 max-w-full items-center gap-2 text-left">
        <h1 className="truncate text-4xl font-black sm:text-5xl">{current?.name ?? "…"}</h1>
        <ChevronDown className="h-6 w-6 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-56">
        <DropdownMenuRadioGroup value={currentId ?? ""} onValueChange={onPick}>
          {lists.map((l) => (
            <DropdownMenuRadioItem key={l.id} value={l.id} className="min-h-11">
              <span className="flex-1">{l.name}</span>
              {l.list_members.length > 1 && <span className="ml-3 text-xs text-muted-foreground">Shared</span>}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Segmented({ value, onChange, type }: { value: View; onChange: (v: View) => void; type: TitleType }) {
  const opts: { id: View; label: string }[] = [
    { id: "todo", label: "To watch" },
    ...(type === "series" ? [{ id: "watching" as View, label: "Watching" }] : []),
    { id: "watched", label: "Watched" },
    { id: "all", label: "All" },
  ];
  return (
    <div className="glass inline-flex rounded-full p-1" role="tablist">
      {opts.map((o) => (
        <button
          key={o.id}
          role="tab"
          aria-selected={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "relative min-h-9 rounded-full px-4 text-sm font-medium transition-colors",
            value === o.id ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {value === o.id && <motion.span layoutId="seg-pill" transition={spring} className="absolute inset-0 rounded-full bg-primary" />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

function SkeletonRows() {
  return (
    <div className="glass space-y-3 rounded-2xl p-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4">
          <div className="shimmer h-16 w-11 rounded-md" />
          <div className="flex-1 space-y-2">
            <div className="shimmer h-4 w-1/3 rounded" />
            <div className="shimmer h-3 w-1/5 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyState({ type, view, filtered, onAdd }: { type: TitleType; view: View; filtered: boolean; onAdd: () => void }) {
  const title = filtered ? "Nothing matches" : view === "watching" ? "Nothing on the go" : view === "watched" ? "Nothing seen yet" : "Intermission";
  const body = filtered
    ? "Try clearing a filter or the search."
    : view === "watching"
      ? "Series with a season marked Watching show up here."
      : view === "watched"
      ? "Titles you mark watched show up here."
      : `No ${type === "movie" ? "movies" : "series"} on the bill. Add the first one.`;
  return (
    <TitleCardBand title={title} kicker={filtered ? "No results" : "The feature presentation"} tone="teal" className="rounded-3xl p-8 sm:p-12">
      <p className="mt-4 max-w-md text-base opacity-90">{body}</p>
      {!filtered && view === "todo" || !filtered && view === "all" ? (
        <Button onClick={onAdd} variant="secondary" className="mt-6 h-11 rounded-full px-5">
          <Plus className="mr-1 h-4 w-4" /> Add {type === "movie" ? "a movie" : "a series"}
        </Button>
      ) : null}
    </TitleCardBand>
  );
}
