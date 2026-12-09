export type TitleType = "movie" | "series";
export type Grade = "bad" | "ok" | "good";
export type SeriesStatus = "want" | "watching" | "partial" | "finished";
export type SeasonStatus = "none" | "watching" | "watched";

export const RATINGS_MAX_AGE_DAYS = 7;
export const SPECIAL_SERVICES = ["Not available", "Unknown"] as const;
export const DEFAULT_SERVICES = ["Netflix", "HBO Max", "Disney+", "Amazon Prime Video"];

export const GRADE_LABEL: Record<Grade, string> = { bad: "Thumbs down", ok: "Thumbs up", good: "Double thumbs up" };
export const STATUS_LABEL: Record<SeriesStatus, string> = {
  want: "To watch",
  watching: "Watching",
  partial: "Partly watched",
  finished: "Watched",
};
export const SEASON_LABEL: Record<SeasonStatus, string> = { none: "To watch", watching: "Watching", watched: "Watched" };

/** Tapping a season cycles: to watch → watching → watched → to watch. */
export function nextSeasonStatus(s: SeasonStatus): SeasonStatus {
  return s === "none" ? "watching" : s === "watching" ? "watched" : "none";
}

/**
 * Series status from per-season statuses. Any season in progress → watching;
 * all seasons watched → finished; some watched, none in progress → partial; else want.
 * `statuses` lists only seasons that have a status (missing = to watch).
 */
export function deriveSeriesStatus(statuses: SeasonStatus[], totalSeasons: number | null): SeriesStatus {
  if (statuses.includes("watching")) return "watching";
  const watched = statuses.filter((s) => s === "watched").length;
  if (watched === 0) return "want";
  if (totalSeasons != null && totalSeasons > 0 && watched >= totalSeasons) return "finished";
  return "partial";
}

/** Status of each season 1..total, from the stored rows. */
export function seasonStatuses(rows: { season_number: number; status?: string | null }[], total: number): SeasonStatus[] {
  const map = new Map(rows.map((r) => [r.season_number, (r.status as SeasonStatus) ?? "watched"]));
  return Array.from({ length: total }, (_, i) => map.get(i + 1) ?? "none");
}

/** Short label for the series progress pill, e.g. "S2 / 6", "3/6", "All 6". */
export function progressToken(statuses: SeasonStatus[]): { status: SeriesStatus; label: string } {
  const total = statuses.length;
  const status = deriveSeriesStatus(statuses.filter((s) => s !== "none"), total);
  if (total === 0) return { status, label: "" };
  if (status === "watching") {
    const idx = statuses.flatMap((s, i) => (s === "watching" ? [i + 1] : []));
    const contiguous = idx[idx.length - 1]! - idx[0]! === idx.length - 1;
    const part =
      idx.length === 1 ? `S${idx[0]}` : contiguous ? `S${idx[0]}\u2013${idx[idx.length - 1]}` : idx.length === 2 ? `S${idx[0]}, S${idx[1]}` : `${idx.length} in progress`;
    return { status, label: `${part} / ${total}` };
  }
  if (status === "finished") return { status, label: `All ${total}` };
  if (status === "partial") return { status, label: `${statuses.filter((s) => s === "watched").length}/${total}` };
  return { status, label: `${total} season${total === 1 ? "" : "s"}` };
}

/** Ratings refresh when opened if older than the max age, or never fetched. */
export function ratingsAreStale(updatedAt: string | null | undefined, now: Date = new Date()): boolean {
  if (!updatedAt) return true;
  const age = now.getTime() - new Date(updatedAt).getTime();
  return age > RATINGS_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
}

export interface MemberLike {
  id: string;
  user_id: string | null;
}

/** A list must keep at least one signed-up member. Pending invites can always be removed. */
export function canRemoveMember(members: MemberLike[], memberId: string): boolean {
  const target = members.find((m) => m.id === memberId);
  if (!target) return false;
  if (!target.user_id) return true;
  return members.some((m) => m.id !== memberId && m.user_id);
}

export const MOVIE_COLUMNS = [
  { id: "year", label: "Year" },
  { id: "genres", label: "Genres" },
  { id: "cast", label: "Top cast" },
  { id: "service", label: "Streaming service" },
  { id: "imdb", label: "IMDb rating" },
  { id: "rt", label: "Tomatometer (critics)" },
  { id: "rt_audience", label: "Popcornmeter (audience)" },
  { id: "watched", label: "Watched" },
  { id: "grade", label: "Grade" },
  { id: "comment", label: "Comment" },
] as const;

export const SERIES_COLUMNS = [
  { id: "year", label: "Year" },
  { id: "genres", label: "Genres" },
  { id: "cast", label: "Top cast" },
  { id: "service", label: "Streaming service" },
  { id: "progress", label: "Progress (season by season)" },
  { id: "imdb", label: "IMDb rating" },
  { id: "rt", label: "Tomatometer (critics)" },
  { id: "rt_audience", label: "Popcornmeter (audience)" },
  { id: "grade", label: "Grade" },
  { id: "comment", label: "Comment" },
] as const;

export function isWatched(item: { watched: boolean; series_status: SeriesStatus }, type: TitleType) {
  return type === "movie" ? item.watched : item.series_status === "finished";
}

export type View = "todo" | "watching" | "watched" | "all";

/** Whether a title belongs in a tab. "watching" = a series with any season in progress. */
export function matchesView(
  item: { watched: boolean; series_status: SeriesStatus; list_title_seasons?: { status?: string | null }[] },
  type: TitleType,
  view: View,
) {
  if (view === "all") return true;
  if (view === "watching") return type === "series" && (item.list_title_seasons ?? []).some((r) => r.status === "watching");
  const w = isWatched(item, type);
  return view === "watched" ? w : !w;
}

export function pickActiveList<T extends { id: string }>(lists: T[] | undefined, param?: string | null, defaultId?: string | null): T | undefined {
  if (!lists) return undefined;
  return lists.find((l) => l.id === param) ?? lists.find((l) => l.id === defaultId) ?? lists[0];
}

/** Tomatometer after a ratings fetch: a fetched value wins; a hand-typed one survives an empty fetch. */
export function mergeCriticsScore(fetched: number | null, current: { rt_score: number | null; rt_score_manual: boolean }) {
  if (fetched != null) return { rt_score: fetched, rt_score_manual: false };
  if (current.rt_score_manual) return { rt_score: current.rt_score, rt_score_manual: true };
  return { rt_score: null, rt_score_manual: false };
}

type LinkTitle = { title: string; year: number | null; imdb_id: string | null };

export function imdbUrl(t: LinkTitle) {
  if (t.imdb_id) return `https://www.imdb.com/title/${t.imdb_id}/`;
  return `https://www.imdb.com/find/?q=${encodeURIComponent([t.title, t.year].filter(Boolean).join(" "))}`;
}

export function rtUrl(t: LinkTitle) {
  return `https://www.rottentomatoes.com/search?search=${encodeURIComponent(t.title)}`;
}
