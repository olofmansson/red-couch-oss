import { motion, useMotionValue, useTransform, type PanInfo } from "framer-motion";
import { Check } from "lucide-react";
import type { ListTitle } from "@/lib/data";
import { isWatched, seasonStatuses, type TitleType } from "@/lib/domain";
import { GradeChip, Poster, RatingIcon, ProgressPill, WatchedMark, seriesSummary } from "./bits";

export function TitleCards({
  rows,
  type,
  onOpen,
  onToggleWatched,
}: {
  rows: ListTitle[];
  type: TitleType;
  onOpen: (id: string) => void;
  onToggleWatched: (r: ListTitle) => void;
}) {
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <Card key={r.id} r={r} type={type} onOpen={onOpen} onToggleWatched={onToggleWatched} />
      ))}
    </ul>
  );
}

function Card({ r, type, onOpen, onToggleWatched }: { r: ListTitle; type: TitleType; onOpen: (id: string) => void; onToggleWatched: (r: ListTitle) => void }) {
  const x = useMotionValue(0);
  const reveal = useTransform(x, [0, 90], [0, 1]);
  const done = isWatched(r, type);
  const statuses = seasonStatuses(r.list_title_seasons, r.titles.seasons ?? 0);

  function onDragEnd(_: unknown, info: PanInfo) {
    // Swipe right to mark watched (movies only; series use the season list).
    if (info.offset.x > 90 && type === "movie") onToggleWatched(r);
  }

  return (
    <motion.li layout className="relative overflow-hidden rounded-2xl">
      {type === "movie" && (
        <motion.div style={{ opacity: reveal }} className="absolute inset-0 flex items-center bg-teal pl-6 text-teal-foreground">
          <Check className="mr-2 h-5 w-5" /> {r.watched ? "To watch" : "Watched"}
        </motion.div>
      )}
      <motion.button
        type="button"
        drag={type === "movie" ? "x" : false}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={{ left: 0, right: 0.6 }}
        style={{ x }}
        onDragEnd={onDragEnd}
        onClick={() => onOpen(r.id)}
        animate={{ opacity: done ? 0.6 : 1 }}
        className="glass relative flex w-full items-center gap-4 rounded-2xl p-3 text-left"
      >
        <Poster src={r.titles.poster_url} title={r.titles.title} layoutId={`poster-${r.id}`} className="h-24 w-16" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate font-semibold">{r.titles.title}</p>
            {done && <WatchedMark />}
          </div>
          {type === "movie" ? (
            <p className="mt-0.5 text-sm text-muted-foreground">{r.watched ? "Watched" : "To watch"}</p>
          ) : (
            <div className="mt-1.5 flex items-center gap-2">
              <ProgressPill statuses={statuses} />
              <span className="truncate text-xs text-muted-foreground">{seriesSummary(statuses, r.series_status)}</span>
            </div>
          )}
          <p className="mt-1 truncate text-xs text-muted-foreground">{r.titles.cast_top3.join(", ") || " "}</p>
          {(r.titles.imdb_rating != null || r.titles.rt_score != null || r.titles.rt_audience_score != null) && (
            <div className="mt-1.5 flex items-center gap-3 text-xs font-medium tabular-nums">
              {r.titles.imdb_rating != null && (
                <span className="inline-flex items-center gap-1" aria-label={`IMDb ${r.titles.imdb_rating.toFixed(1)}`}>
                  <RatingIcon kind="imdb" />{r.titles.imdb_rating.toFixed(1)}
                </span>
              )}
              {r.titles.rt_score != null && (
                <span className="inline-flex items-center gap-1" aria-label={`Tomatometer ${r.titles.rt_score}%`}>
                  <RatingIcon kind="rt" />{r.titles.rt_score}%
                </span>
              )}
              {r.titles.rt_audience_score != null && (
                <span className="inline-flex items-center gap-1" aria-label={`Popcornmeter ${r.titles.rt_audience_score}%`}>
                  <RatingIcon kind="rt-audience" />{r.titles.rt_audience_score}%
                </span>
              )}
            </div>
          )}
        </div>
        <GradeChip grade={r.grade} emptyAs="none" />
      </motion.button>
    </motion.li>
  );
}
