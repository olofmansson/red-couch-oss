import type { ReactNode } from "react";
import { motion } from "framer-motion";
import type { ListTitle } from "@/lib/data";
import { isWatched, seasonStatuses, type TitleType } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { CommentDot, GradeChip, Poster, Rating, RatingLabel, ProgressPill, WatchedMark, WatchedToggle } from "./bits";

interface Col {
  id: string;
  label: string;
  hint?: string;
  cell?: string;
  className?: string;
  render: (r: ListTitle) => ReactNode;
}

export function TitleTable({
  rows,
  type,
  hidden,
  condensed,
  onOpen,
  onToggleWatched,
}: {
  rows: ListTitle[];
  type: TitleType;
  hidden: string[];
  condensed: boolean;
  onOpen: (id: string) => void;
  onToggleWatched: (r: ListTitle) => void;
}) {
  const all: Col[] = [
    { id: "year", label: "Year", render: (r) => <span className="tabular-nums">{r.titles.year ?? "—"}</span> },
    { id: "genres", label: "Genres", cell: "min-w-40", render: (r) => <span className="line-clamp-1 text-muted-foreground">{r.titles.genres.slice(0, 3).join(", ") || "—"}</span> },
    { id: "cast", label: "Top cast", cell: "min-w-40", render: (r) => <span className="line-clamp-1 text-muted-foreground">{r.titles.cast_top3.join(", ") || "—"}</span> },
    { id: "service", label: "Service", render: (r) => <span className="whitespace-nowrap">{r.service}</span> },
    {
      id: "progress",
      label: "Progress",
      render: (r) => <ProgressPill statuses={seasonStatuses(r.list_title_seasons, r.titles.seasons ?? 0)} />,
    },
    { id: "imdb", label: "IMDb", cell: "w-14 whitespace-nowrap", render: (r) => <Rating value={r.titles.imdb_rating} kind="imdb" /> },
    { id: "rt", label: "Tomatometer", hint: "Tomatometer: Rotten Tomatoes critics score", cell: "w-14 whitespace-nowrap", render: (r) => <Rating value={r.titles.rt_score} kind="rt" /> },
    { id: "rt_audience", label: "Popcornmeter", hint: "Popcornmeter: Rotten Tomatoes audience score, entered by hand", cell: "w-14 whitespace-nowrap", render: (r) => <Rating value={r.titles.rt_audience_score} kind="rt-audience" /> },
    { id: "watched", label: "Watched", render: (r) => <WatchedToggle watched={r.watched} onToggle={() => onToggleWatched(r)} /> },
    { id: "grade", label: "Grade", render: (r) => <GradeChip grade={r.grade} /> },
    { id: "comment", label: "Note", render: (r) => <CommentDot has={!!r.comment} /> },
  ];
  const movieIds = ["year", "genres", "cast", "service", "imdb", "rt", "rt_audience", "watched", "grade", "comment"];
  const seriesIds = ["year", "genres", "cast", "service", "progress", "imdb", "rt", "rt_audience", "grade", "comment"];
  const condensedIds = type === "movie" ? ["watched", "grade", "imdb"] : ["progress", "grade", "imdb"];
  const ids = condensed ? condensedIds : (type === "movie" ? movieIds : seriesIds).filter((id) => !hidden.includes(id));
  const cols = ids.map((id) => all.find((c) => c.id === id)!);

  return (
    <div className="glass overflow-x-auto rounded-2xl">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
            <th className="w-16 px-4 py-3" />
            <th className="px-2 py-3 font-semibold">Title</th>
            {cols.map((c) => (
              <th key={c.id} title={c.hint} className={cn("whitespace-nowrap px-3 py-3 font-semibold", c.cell)}>
                {c.id === "rt" || c.id === "rt_audience" ? <RatingLabel kind={c.id === "rt" ? "rt" : "rt-audience"} label={c.label} iconOnly /> : c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const done = isWatched(r, type);
            return (
              <motion.tr
                key={r.id}
                layout
                initial={{ opacity: 0 }}
                animate={{ opacity: done ? 0.55 : 1 }}
                onClick={() => onOpen(r.id)}
                className={cn("cursor-pointer border-b border-border/60 transition-colors last:border-0 hover:bg-accent/50")}
              >
                <td className="px-4 py-2">
                  {/* Clip box: while the detail sheet is open, the shared-layout follower stays here translated toward the sheet; without clipping it widens the table's scroll area. overflow-clip is not enough in Chrome; keep overflow-hidden. */}
                  <div className="h-16 w-11 overflow-hidden rounded-md">
                    <Poster src={r.titles.poster_url} title={r.titles.title} layoutId={`poster-${r.id}`} className="h-16 w-11" />
                  </div>
                </td>
                <td className="min-w-44 px-2 py-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{r.titles.title}</span>
                    {done && <WatchedMark />}
                  </div>
                  {condensed && r.titles.year && <span className="text-xs text-muted-foreground">{r.titles.year}</span>}
                </td>
                {cols.map((c) => (
                  <td key={c.id} className={cn("max-w-48 px-3 py-2", c.cell)} onClick={c.id === "watched" ? (e) => e.stopPropagation() : undefined}>
                    {c.render(r)}
                  </td>
                ))}
              </motion.tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
