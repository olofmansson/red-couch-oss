import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ListTitle } from "@/lib/data";
import { GRADE_LABEL, type Grade } from "@/lib/domain";
import { GradeIcon } from "./bits";
import { cn } from "@/lib/utils";

export interface FilterState {
  genres: string[];
  service: string | null;
  cast: string | null;
  grade: Grade | "none" | null;
}
export const emptyFilters: FilterState = { genres: [], service: null, cast: null, grade: null };

const ANY = "__any";

export function Filters({ rows, value, onChange }: { rows: ListTitle[]; value: FilterState; onChange: (v: FilterState) => void }) {
  const { genres, services, cast } = useMemo(() => {
    const g = new Set<string>(), s = new Set<string>(), c = new Set<string>();
    rows.forEach((r) => {
      r.titles.genres.forEach((x) => g.add(x));
      s.add(r.service);
      r.titles.cast_top3.forEach((x) => c.add(x));
    });
    return { genres: [...g].sort(), services: [...s].sort(), cast: [...c].sort() };
  }, [rows]);

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label>Genres</Label>
        {genres.length === 0 ? (
          <p className="text-sm text-muted-foreground">No genres yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {genres.map((g) => {
              const on = value.genres.includes(g);
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => onChange({ ...value, genres: on ? value.genres.filter((x) => x !== g) : [...value.genres, g] })}
                  className={cn(
                    "min-h-9 rounded-full border px-3 text-sm transition-colors",
                    on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background/70 hover:bg-accent",
                  )}
                >
                  {g}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <Pick label="Streaming service" value={value.service} options={services} onChange={(v) => onChange({ ...value, service: v })} />
      <Pick label="Cast member" value={value.cast} options={cast} onChange={(v) => onChange({ ...value, cast: v })} />
      <div className="space-y-2">
        <Label>Grade</Label>
        <Select value={value.grade ?? ANY} onValueChange={(v) => onChange({ ...value, grade: v === ANY ? null : (v as FilterState["grade"]) })}>
          <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>Any grade</SelectItem>
            {(["good", "ok", "bad"] as Grade[]).map((g) => (
              <SelectItem key={g} value={g}>
                <span className="inline-flex items-center gap-2"><GradeIcon grade={g} className="h-4 w-4" />{GRADE_LABEL[g]}</span>
              </SelectItem>
            ))}
            <SelectItem value="none">Not graded</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Button variant="outline" className="h-11 w-full rounded-full" onClick={() => onChange(emptyFilters)}>
        Clear filters
      </Button>
    </div>
  );
}

function Pick({ label, value, options, onChange }: { label: string; value: string | null; options: string[]; onChange: (v: string | null) => void }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Select value={value ?? ANY} onValueChange={(v) => onChange(v === ANY ? null : v)}>
        <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>Any</SelectItem>
          {options.map((o) => (
            <SelectItem key={o} value={o}>{o}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
