import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { formatDistanceToNow } from "date-fns";
import { ArrowUpRight, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import {
  keys,
  useProfiles,
  useRemoveListTitle,
  useServices,
  useSetAudienceScore,
  useSetCriticsScore,
  useSetAllSeasons,
  useSetSeasonStatus,
  useUpdateListTitle,
  type ListTitle,
} from "@/lib/data";
import { SEASON_LABEL, SPECIAL_SERVICES, imdbUrl, ratingsAreStale, rtUrl, seasonStatuses, type SeasonStatus } from "@/lib/domain";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { refreshRatings } from "@/lib/media.functions";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { GradePicker, Poster, RatingIcon, StatusSwatch, TitleCardBand, WatchedToggle, seriesSummary } from "./bits";

export function TitleDetail({ item, listId, onClose }: { item: ListTitle | null; listId: string; onClose: () => void }) {
  const bp = useBreakpoint();
  const open = !!item;
  const body = item ? <DetailBody key={item.id} item={item} listId={listId} onClose={onClose} /> : null;
  // Keep the last poster during the close fade-out.
  const lastPoster = useRef<string | null>(null);
  if (item) lastPoster.current = item.titles.poster_url;
  const poster = lastPoster.current;

  if (bp === "phone") {
    return (
      <Drawer open={open} onOpenChange={(o) => !o && onClose()}>
        <DrawerContent className="h-[94vh] bg-background">
          <DrawerTitle className="sr-only">{item?.titles.title ?? "Title"}</DrawerTitle>
          <div className="safe-bottom overflow-y-auto">{body}</div>
        </DrawerContent>
      </Drawer>
    );
  }
  // Poster glow + scrim live in one overlay layer so they fade together; the scrim
  // sits above the glow so the backdrop can never be brighter than the page.
  const backdrop = (
    <>
      {poster && <img src={poster} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-3xl" />}
      <div aria-hidden className="absolute inset-0 bg-black/80" />
    </>
  );
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent backdrop={backdrop} side="right" className="w-full overflow-y-auto border-l bg-background/90 p-0 backdrop-blur-2xl sm:max-w-lg">
        <SheetTitle className="sr-only">{item?.titles.title ?? "Title"}</SheetTitle>
        {body}
      </SheetContent>
    </Sheet>
  );
}

const SEASON_BG: Record<SeasonStatus, string> = { none: "bg-status-none", watching: "bg-status-watching", watched: "bg-status-watched" };

const SEASON_OPTIONS: { value: SeasonStatus; label: string; on: string }[] = [
  { value: "none", label: SEASON_LABEL.none, on: "bg-status-none text-foreground" },
  { value: "watching", label: SEASON_LABEL.watching, on: "bg-status-watching text-mustard-foreground" },
  { value: "watched", label: SEASON_LABEL.watched, on: "bg-status-watched text-teal-foreground" },
];

const tones = ["tomato", "mustard", "teal", "espresso"] as const;

function DetailBody({ item, listId, onClose }: { item: ListTitle; listId: string; onClose: () => void }) {
  const t = item.titles;
  const qc = useQueryClient();
  const update = useUpdateListTitle(listId);
  const setSeason = useSetSeasonStatus(listId);
  const setAll = useSetAllSeasons(listId);
  const remove = useRemoveListTitle(listId);
  const { data: services } = useServices();
  const { data: profiles } = useProfiles();
  const refresh = useServerFn(refreshRatings);
  const [refreshing, setRefreshing] = useState(false);
  const [comment, setComment] = useState(item.comment ?? "");
  const setAudience = useSetAudienceScore(listId);
  const setCritics = useSetCriticsScore(listId);
  const showCriticsInput = t.rt_score == null || t.rt_score_manual;
  const tried = useRef(false);

  const tone = tones[t.title.length % tones.length];

  async function doRefresh() {
    setRefreshing(true);
    try {
      const res = await refresh({ data: { titleId: t.id } });
      if (!res.ok) toast.error(res.error ?? "Couldn't refresh ratings");
      await qc.invalidateQueries({ queryKey: keys.listTitles(listId) });
    } catch {
      toast.error("Couldn't refresh ratings");
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    if (!tried.current && ratingsAreStale(t.ratings_updated_at)) {
      tried.current = true;
      void doRefresh();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const serviceOptions = Array.from(new Set([...(services ?? []).map((s) => s.name), ...SPECIAL_SERVICES, item.service]));
  const editor = profiles?.find((p) => p.id === item.comment_edited_by);
  const seasons = t.seasons ?? 0;
  const statuses = seasonStatuses(item.list_title_seasons, seasons);

  function saveComment() {
    const next = comment.trim() || null;
    if (next === (item.comment ?? null)) return;
    update.mutate({ id: item.id, patch: { comment: next } });
  }

  async function removeItem() {
    const snapshot = item;
    await remove.mutateAsync(item.id);
    onClose();
    toast(`Removed “${t.title}”`, {
      action: {
        label: "Undo",
        onClick: async () => {
          const { data, error } = await supabase
            .from("list_titles")
            .insert({
              list_id: snapshot.list_id,
              title_id: snapshot.title_id,
              service: snapshot.service,
              watched: snapshot.watched,
              watched_at: snapshot.watched_at,
              grade: snapshot.grade,
              comment: snapshot.comment,
              comment_edited_by: snapshot.comment_edited_by,
              comment_edited_at: snapshot.comment_edited_at,
              series_status: snapshot.series_status,
              added_at: snapshot.added_at,
            })
            .select("id")
            .single();
          if (!error && data && snapshot.list_title_seasons.length) {
            await supabase
              .from("list_title_seasons")
              .insert(snapshot.list_title_seasons.map((s) => ({ list_title_id: data.id, season_number: s.season_number, status: s.status ?? "watched" })));
          }
          qc.invalidateQueries({ queryKey: keys.listTitles(listId) });
        },
      },
    });
  }

  return (
    <div>
      <TitleCardBand title={t.title} kicker={[t.type === "movie" ? "Feature film" : "Series", t.year].filter(Boolean).join(" · ")} tone={tone} className="px-6 pb-8 pt-12">
        <div className="mt-6 flex items-end gap-5">
          <Poster src={t.poster_url} title={t.title} layoutId={`poster-${item.id}`} className="h-44 w-30 shadow-2xl" />
          <div className="space-y-2 pb-1 text-sm">
            <div className="flex flex-wrap gap-x-5 gap-y-3">
              <Score href={imdbUrl(t)} label="IMDb" value={t.imdb_rating != null ? t.imdb_rating.toFixed(1) : "—"} />
              <Score href={rtUrl(t)} label="Tomatometer" sub={t.rt_score_manual ? "Critics · by hand" : "Critics"} icon={<RatingIcon kind="rt" className="h-5 w-5 rounded-full bg-cream p-0.5" />} value={t.rt_score != null ? `${t.rt_score}%` : "—"} />
              <Score href={rtUrl(t)} label="Popcornmeter" sub="Audience" icon={<RatingIcon kind="rt-audience" className="h-4 w-4 text-current" />} value={t.rt_audience_score != null ? `${t.rt_audience_score}%` : "—"} />
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <ExtLink href={imdbUrl(t)}>IMDb</ExtLink>
              <ExtLink href={rtUrl(t)}>Rotten Tomatoes</ExtLink>
            </div>
            <div className="flex items-center gap-2 text-xs opacity-80">
              <span>{t.ratings_updated_at ? `Updated ${formatDistanceToNow(new Date(t.ratings_updated_at))} ago` : "Not fetched yet"}</span>
              <button
                type="button"
                aria-label="Refresh ratings"
                onClick={doRefresh}
                disabled={refreshing}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-cream/20"
              >
                <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
              </button>
            </div>
          </div>
        </div>
      </TitleCardBand>

      <div className="space-y-7 p-6">
        {(t.genres.length > 0 || t.description) && (
          <section className="space-y-2">
            {t.genres.length > 0 && <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">{t.genres.join(" · ")}</p>}
            {t.description && <p className="leading-relaxed text-muted-foreground">{t.description}</p>}
          </section>
        )}
        {t.cast_full.length > 0 && (
          <section>
            <Label>Cast</Label>
            <p className="mt-1 text-sm text-muted-foreground">{t.cast_full.join(", ")}</p>
          </section>
        )}

        <section className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Where to watch</Label>
            <Select value={item.service} onValueChange={(v) => update.mutate({ id: item.id, patch: { service: v } })}>
              <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
              <SelectContent>
                {serviceOptions.map((s) => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {t.type === "movie" && (
            <div className="space-y-2">
              <Label>Watched</Label>
              <div className="flex items-center gap-2">
                <WatchedToggle
                  size="lg"
                  watched={item.watched}
                  onToggle={() =>
                    update.mutate({ id: item.id, patch: { watched: !item.watched, watched_at: !item.watched ? new Date().toISOString() : null } })
                  }
                />
                <span className="text-sm text-muted-foreground">
                  {item.watched && item.watched_at ? `on ${new Date(item.watched_at).toLocaleDateString()}` : "Not yet"}
                </span>
              </div>
            </div>
          )}
        </section>

        {t.type === "series" && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="inline-flex items-center gap-2">
                <StatusSwatch status={item.series_status} /> Seasons
                <span className="font-normal text-muted-foreground">· {seriesSummary(statuses, item.series_status)}</span>
              </Label>
              {seasons > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" className="h-11">Set all</Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {(["watched", "watching", "none"] as SeasonStatus[]).map((st) => (
                      <DropdownMenuItem key={st} onClick={() => setAll.mutate({ item, status: st })}>
                        <span className={cn("mr-2 h-3 w-3 rounded-full", SEASON_BG[st])} /> {SEASON_LABEL[st]}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
            {seasons === 0 ? (
              <p className="text-sm text-muted-foreground">Season count unknown.</p>
            ) : (
              <ul className={cn("divide-y rounded-xl border", seasons > 6 && "max-h-[22rem] overflow-y-auto")}>
                {statuses.map((st, i) => {
                  const n = i + 1;
                  return (
                    <li key={n} className="flex items-center justify-between gap-3 px-3 py-1.5">
                      <span className="text-sm font-semibold">Season {n}</span>
                      <div role="radiogroup" aria-label={`Season ${n}`} className="inline-flex rounded-full border bg-muted/40 p-0.5">
                        {SEASON_OPTIONS.map((opt) => {
                          const on = st === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              role="radio"
                              aria-checked={on}
                              aria-label={SEASON_LABEL[opt.value]}
                              onClick={() => !on && setSeason.mutate({ item, season: n, status: opt.value })}
                              className={cn(
                                "min-h-11 rounded-full px-3 text-xs font-semibold transition-colors lg:h-7.5 lg:min-h-0 lg:px-2.5",
                                on ? opt.on : "text-muted-foreground hover:text-foreground",
                              )}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        <div className="flex flex-wrap gap-x-8 gap-y-4">
          {showCriticsInput && (
            <ScoreInput
              id="tomato"
              kind="rt"
              label="Tomatometer"
              name="Tomatometer"
              value={t.rt_score}
              onSave={(score) => setCritics.mutate({ titleId: t.id, score })}
              note="Not found by the ratings service. Entered by hand, shared with the list."
            />
          )}
          <ScoreInput
            id="popcorn"
            kind="rt-audience"
            label="Popcornmeter"
            name="Popcornmeter"
            value={t.rt_audience_score}
            onSave={(score) => setAudience.mutate({ titleId: t.id, score })}
            note="Rotten Tomatoes audience score. Entered by hand, shared with the list."
          />
        </div>

        <section className="space-y-2">
          <Label>Grade</Label>
          <div>
            <GradePicker value={item.grade} onChange={(g) => update.mutate({ id: item.id, patch: { grade: g } })} />
          </div>
        </section>

        <section className="space-y-2">
          <Label htmlFor="comment">Comment</Label>
          <Textarea id="comment" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} onBlur={saveComment} placeholder="A note about this title" />
          {item.comment_edited_at && (
            <p className="text-xs text-muted-foreground">
              Edited {formatDistanceToNow(new Date(item.comment_edited_at))} ago
              {editor ? ` by ${editor.display_name ?? editor.email}` : ""}
            </p>
          )}
        </section>

        <Button variant="ghost" className="h-11 text-destructive hover:text-destructive" onClick={removeItem}>
          <Trash2 className="mr-2 h-4 w-4" /> Remove from list
        </Button>
      </div>
    </div>
  );
}

function Score({ label, sub, icon, value, href }: { label: string; sub?: string; icon?: ReactNode; value: string; href?: string }) {
  const inner = (
    <>
      <p className="flex items-center gap-1.5 font-display text-3xl font-black leading-none">{icon}{value}</p>
      <p className="mt-1 inline-flex items-center gap-0.5 text-[11px] uppercase tracking-wider opacity-80">
        {label}
        {href && <ArrowUpRight className="h-3 w-3" aria-hidden />}
      </p>
      {sub && <p className="text-[10px] uppercase tracking-wider opacity-60">{sub}</p>}
    </>
  );
  if (!href) return <div>{inner}</div>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`${label} ${value}, opens in a new tab`} className="-m-1.5 block min-h-11 rounded-xl p-1.5 transition-colors hover:bg-cream/15 focus-visible:outline-2 focus-visible:outline-current">
      {inner}
    </a>
  );
}

function ExtLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1 rounded-full border border-current/30 bg-cream/10 px-3 text-xs font-semibold transition-colors hover:bg-cream/25">
      {children}
      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
    </a>
  );
}

function ScoreInput({
  id,
  kind,
  label,
  name,
  value,
  onSave,
  note,
}: {
  id: string;
  kind: "rt" | "rt-audience";
  label: string;
  name: string;
  value: number | null;
  onSave: (score: number | null) => void;
  note: string;
}) {
  const [text, setText] = useState(value != null ? String(value) : "");
  useEffect(() => setText(value != null ? String(value) : ""), [value]);
  function save() {
    const raw = text.trim();
    const n = raw === "" ? null : Math.round(Number(raw));
    if (n != null && (!Number.isFinite(n) || n < 0 || n > 100)) {
      toast.error(`${name} must be between 0 and 100`);
      setText(value != null ? String(value) : "");
      return;
    }
    setText(n == null ? "" : String(n));
    if (n !== value) onSave(n);
  }
  return (
    <section className="max-w-56 space-y-2">
      <Label htmlFor={id} className="inline-flex items-center gap-1.5">
        <RatingIcon kind={kind} /> {label} <span className="font-normal text-muted-foreground">(optional)</span>
      </Label>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={0}
          max={100}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          placeholder="—"
          className="h-11 w-24 tabular-nums"
        />
        <span className="text-sm text-muted-foreground">%</span>
      </div>
      <p className="text-xs text-muted-foreground">{note}</p>
    </section>
  );
}
