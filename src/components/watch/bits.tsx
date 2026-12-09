import type { ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Film, MessageSquare, Popcorn, ThumbsDown, ThumbsUp } from "lucide-react";
import type { Grade, SeasonStatus, SeriesStatus } from "@/lib/domain";
import { GRADE_LABEL, STATUS_LABEL, progressToken } from "@/lib/domain";
import { cn } from "@/lib/utils";

export const spring = { type: "spring", stiffness: 420, damping: 34 } as const;

export function Poster({
  src,
  title,
  layoutId,
  className,
}: {
  src: string | null;
  title: string;
  layoutId?: string | undefined;
  className?: string;
}) {
  return (
    <motion.div
      {...(layoutId ? { layoutId } : {})}
      transition={spring}
      className={cn("relative shrink-0 overflow-hidden rounded-md bg-muted", className)}
    >
      {src ? (
        <img src={src} alt={`${title} poster`} loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-secondary text-muted-foreground">
          <Film className="h-1/3 w-1/3" />
        </div>
      )}
    </motion.div>
  );
}

const gradeStyles: Record<Grade, string> = {
  bad: "bg-grade-bad text-primary-foreground",
  ok: "bg-grade-ok text-mustard-foreground",
  good: "bg-grade-good text-teal-foreground",
};

/** Thumb icon for a grade: down, up, or two overlapping ups. */
export function GradeIcon({ grade, className }: { grade: Grade; className?: string }) {
  if (grade === "bad") return <ThumbsDown aria-hidden className={cn("h-3.5 w-3.5", className)} strokeWidth={2.25} />;
  if (grade === "ok") return <ThumbsUp aria-hidden className={cn("h-3.5 w-3.5", className)} strokeWidth={2.25} />;
  return (
    <span aria-hidden className="inline-flex items-center">
      <ThumbsUp className={cn("h-3.5 w-3.5", className)} strokeWidth={2.25} />
      <ThumbsUp className={cn("-ml-1.5 h-3.5 w-3.5", className)} strokeWidth={2.25} />
    </span>
  );
}

export function GradeChip({ grade, className, emptyAs = "dash" }: { grade: Grade | null; className?: string; emptyAs?: "dash" | "none" }) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      {grade ? (
        <motion.span
          key={grade}
          layout
          role="img"
          aria-label={GRADE_LABEL[grade]}
          title={GRADE_LABEL[grade]}
          initial={{ scale: 0.6, opacity: 0, borderRadius: 4 }}
          animate={{ scale: 1, opacity: 1, borderRadius: 999 }}
          exit={{ scale: 0.6, opacity: 0 }}
          transition={spring}
          className={cn("inline-flex h-6 min-w-6 items-center justify-center px-1.5", gradeStyles[grade], className)}
        >
          <GradeIcon grade={grade} />
        </motion.span>
      ) : emptyAs === "none" ? null : (
        <motion.span key="none" className={cn("text-xs text-muted-foreground", className)}>
          —
        </motion.span>
      )}
    </AnimatePresence>
  );
}

export function GradePicker({ value, onChange }: { value: Grade | null; onChange: (g: Grade | null) => void }) {
  const opts: Grade[] = ["bad", "ok", "good"];
  return (
    <div className="inline-flex rounded-full bg-muted p-1" role="radiogroup" aria-label="Grade">
      {opts.map((g) => {
        const on = value === g;
        return (
          <button
            key={g}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={GRADE_LABEL[g]}
            title={GRADE_LABEL[g]}
            onClick={() => onChange(on ? null : g)}
            className={cn(
              "relative min-h-11 rounded-full px-4 text-sm font-medium transition-colors",
              on ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {on && (
              <motion.span layoutId="grade-pill" transition={spring} className={cn("absolute inset-0 rounded-full", gradeStyles[g])} />
            )}
            <span className={cn("relative flex items-center", on && g === "ok" && "text-mustard-foreground")}><GradeIcon grade={g} className="h-4 w-4" /></span>
          </button>
        );
      })}
    </div>
  );
}

export function WatchedToggle({
  watched,
  onToggle,
  size = "md",
}: {
  watched: boolean;
  onToggle: () => void;
  size?: "md" | "lg";
}) {
  const dim = size === "lg" ? "h-12 w-12" : "h-9 w-9";
  return (
    <button
      type="button"
      aria-pressed={watched}
      aria-label={watched ? "Mark as not watched" : "Mark as watched"}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className="inline-flex min-h-11 min-w-11 items-center justify-center"
    >
      <motion.span
        animate={{ scale: watched ? [1, 1.25, 1] : 1 }}
        transition={{ duration: 0.35 }}
        className={cn(
          "flex items-center justify-center rounded-full border-2 transition-colors",
          dim,
          watched ? "border-teal bg-teal text-teal-foreground" : "border-border text-transparent hover:border-teal",
        )}
      >
        <svg viewBox="0 0 24 24" className="h-1/2 w-1/2" fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round">
          <motion.path
            d="M5 12.5l4.5 4.5L19 7.5"
            initial={false}
            animate={{ pathLength: watched ? 1 : 0 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
          />
        </svg>
      </motion.span>
    </button>
  );
}

export function WatchedMark() {
  return (
    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-teal text-teal-foreground">
      <Check className="h-3 w-3" strokeWidth={3} />
    </span>
  );
}

export function CommentDot({ has }: { has: boolean }) {
  return has ? <MessageSquare className="h-4 w-4 text-teal" aria-label="Has comment" /> : <span className="text-muted-foreground">—</span>;
}

export type RatingKind = "imdb" | "rt" | "rt-audience";

/** Tomato (critics) or popcorn bucket (audience) mark. */
export function RatingIcon({ kind, className }: { kind: RatingKind; className?: string }) {
  if (kind === "imdb")
    return (
      <span aria-hidden className={cn("inline-flex h-3.5 shrink-0 items-center rounded-[3px] bg-mustard px-1 text-[9px] font-black leading-none tracking-tight text-mustard-foreground", className)}>
        IMDb
      </span>
    );
  if (kind === "rt-audience") return <Popcorn aria-hidden className={cn("h-3.5 w-3.5 shrink-0 text-mustard", className)} />;
  return (
    <svg aria-hidden viewBox="0 0 16 16" className={cn("h-3.5 w-3.5 shrink-0", className)}>
      <circle cx="8" cy="9.5" r="5.5" className="fill-tomato" />
      <path d="M8 4.5 6 2.5M8 4.5l2.2-1.8M8 4.5 5 4M8 4.5l3 -.3" className="stroke-teal" strokeWidth="1.6" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function RatingLabel({ kind, label, iconOnly }: { kind: "rt" | "rt-audience"; label: string; iconOnly?: boolean }) {
  if (iconOnly)
    return (
      <span role="img" aria-label={label} className="inline-flex items-center">
        <RatingIcon kind={kind} className="h-4 w-4" />
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1.5">
      <RatingIcon kind={kind} />
      {label}
    </span>
  );
}

export function Rating({ value, kind }: { value: number | null; kind: RatingKind }) {
  if (value == null) return <span className="text-muted-foreground/50">—</span>;
  return (
    <span className="font-medium tabular-nums">
      {kind === "imdb" ? value.toFixed(1) : `${value}%`}
    </span>
  );
}

/** 1960s opening-credits title card: flat color block, oversized type, one graphic shape. */
export function TitleCardBand({
  title,
  kicker,
  tone,
  children,
  className,
}: {
  title: string;
  kicker?: string;
  tone?: "tomato" | "mustard" | "teal" | "espresso" | undefined;
  children?: ReactNode;
  className?: string;
}) {
  const t0 = tone ?? "tomato";
  const tones = {
    tomato: "bg-tomato text-cream",
    mustard: "bg-mustard text-espresso",
    teal: "bg-teal text-cream",
    espresso: "bg-espresso text-cream",
  } as const;
  const shape = {
    tomato: "bg-mustard",
    mustard: "bg-tomato",
    teal: "bg-mustard",
    espresso: "bg-tomato",
  } as const;
  return (
    <div className={cn("relative overflow-hidden", tones[t0], className)}>
      <div className={cn("absolute -right-16 -top-16 h-56 w-56 rounded-full opacity-90", shape[t0])} />
      <div className="relative">
        {kicker && <p className="text-xs font-semibold uppercase tracking-[0.3em] opacity-80">{kicker}</p>}
        <h2 className="font-display text-4xl font-black leading-[0.95] tracking-tight sm:text-5xl">{title}</h2>
        {children}
      </div>
    </div>
  );
}

const SEG_BG: Record<SeasonStatus, string> = { none: "bg-status-none", watching: "bg-status-watching", watched: "bg-status-watched" };

/** One colour dot for the whole series: grey, yellow, green, or half grey, half green when partly watched. */
export function StatusSwatch({ status, className }: { status: SeriesStatus; className?: string }) {
  const cls = status === "partial" ? "status-split" : status === "watching" ? SEG_BG.watching : status === "finished" ? SEG_BG.watched : SEG_BG.none;
  return <span aria-hidden className={cn("inline-block h-3 w-3 shrink-0 rounded-full", cls, className)} />;
}

export function seriesSummary(statuses: SeasonStatus[], status: SeriesStatus) {
  const total = statuses.length;
  const watched = statuses.filter((s) => s === "watched").length;
  const current = statuses.findIndex((s) => s === "watching");
  if (current >= 0) return `Season ${current + 1}${total ? ` of ${total}` : ""} in progress`;
  if (status === "finished") return "All seasons watched";
  if (watched > 0) return `${watched} of ${total} seasons watched`;
  return total ? `${STATUS_LABEL.want} · ${total} season${total === 1 ? "" : "s"}` : STATUS_LABEL.want;
}

/** Cinema token pill: status dot plus a short progress label. */
export function ProgressPill({ statuses, className }: { statuses: SeasonStatus[]; className?: string }) {
  const { status, label } = progressToken(statuses);
  const full = seriesSummary(statuses, status);
  return (
    <span
      title={full}
      aria-label={full}
      role="img"
      className={cn(
        "inline-flex h-6 min-w-16 items-center gap-1.5 whitespace-nowrap rounded-full border border-border/60 bg-pill px-2 text-xs font-medium tabular-nums",
        status === "want" ? "text-muted-foreground" : "text-foreground",
        className,
      )}
    >
      <StatusSwatch status={status} className="h-2.5 w-2.5" />
      {label}
    </span>
  );
}
