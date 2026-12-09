import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { addTitleToList, keys, useServices, type List, type NewTitleInput } from "@/lib/data";
import { SPECIAL_SERVICES, type TitleType } from "@/lib/domain";
import { getMediaStatus, getTitleDetails, refreshRatings, searchTitles } from "@/lib/media.functions";
import { cn } from "@/lib/utils";
import { Poster } from "./bits";

type Step = "search" | "manual" | "confirm";

export function AddTitleDialog({
  open,
  onOpenChange,
  type,
  lists,
  defaultListId,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  type: TitleType;
  lists: List[];
  defaultListId: string;
}) {
  const bp = useBreakpoint();
  const qc = useQueryClient();
  const statusFn = useServerFn(getMediaStatus);
  const searchFn = useServerFn(searchTitles);
  const detailsFn = useServerFn(getTitleDetails);
  const ratingsFn = useServerFn(refreshRatings);
  const { data: status } = useQuery({ queryKey: ["media-status"], queryFn: () => statusFn(), enabled: open, staleTime: 60_000 });
  const { data: services } = useServices();

  const [step, setStep] = useState<Step>("search");
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [picked, setPicked] = useState<NewTitleInput | null>(null);
  const [loadingPick, setLoadingPick] = useState<number | null>(null);
  const [manual, setManual] = useState({ title: "", year: "" });
  const [listId, setListId] = useState(defaultListId);
  const [service, setService] = useState("Unknown");
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setStep("search");
      setQuery("");
      setPicked(null);
      setManual({ title: "", year: "" });
      setListId(defaultListId);
      setService("Unknown");
      setComment("");
    }
  }, [open, defaultListId]);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(id);
  }, [query]);

  const tmdbOn = status?.tmdb ?? false;
  const { data: results, isFetching } = useQuery({
    queryKey: ["tmdb-search", type, debounced],
    queryFn: () => searchFn({ data: { query: debounced, type } }),
    enabled: open && tmdbOn && debounced.length > 1,
  });

  useEffect(() => {
    if (open && status && !status.tmdb) setStep("manual");
  }, [open, status]);

  async function pick(tmdbId: number) {
    setLoadingPick(tmdbId);
    try {
      const d = await detailsFn({ data: { tmdb_id: tmdbId, type } });
      setPicked(d);
      setStep("confirm");
    } catch {
      toast.error("Couldn't load that title");
    } finally {
      setLoadingPick(null);
    }
  }

  function toManualConfirm() {
    if (!manual.title.trim()) return;
    setPicked({ type, title: manual.title.trim(), year: manual.year ? Number(manual.year) : null });
    setStep("confirm");
  }

  async function save() {
    if (!picked) return;
    setSaving(true);
    try {
      const titleId = await addTitleToList(picked, listId, service, comment);
      toast.success(`Added “${picked.title}”`);
      onOpenChange(false);
      qc.invalidateQueries({ queryKey: keys.listTitles(listId) });
      ratingsFn({ data: { titleId } })
        .then(() => qc.invalidateQueries({ queryKey: keys.listTitles(listId) }))
        .catch(() => undefined);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't add title");
    } finally {
      setSaving(false);
    }
  }

  const noun = type === "movie" ? "movie" : "series";
  const serviceOptions = Array.from(new Set([...(services ?? []).map((s) => s.name), ...SPECIAL_SERVICES]));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "glass gap-0 overflow-hidden p-0",
          bp === "phone" ? "h-[100dvh] max-w-none rounded-none border-0" : "max-w-xl rounded-3xl",
        )}
      >
        <div className="flex h-full max-h-[100dvh] flex-col sm:max-h-[80vh]">
          <div className="safe-top border-b px-6 pb-4 pt-6">
            <DialogTitle className="font-display text-3xl font-black">Add a {noun}</DialogTitle>
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            {step === "search" && (
              <div className="space-y-4">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                  <Input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${noun} titles`} className="h-14 rounded-2xl pl-12 text-lg" />
                </div>
                {isFetching && <p className="text-sm text-muted-foreground">Searching…</p>}
                <ul className="space-y-2">
                  {results?.results.map((r: { tmdb_id: number; title: string; year: number | null; poster_url: string | null }) => (
                    <li key={r.tmdb_id}>
                      <button
                        type="button"
                        onClick={() => pick(r.tmdb_id)}
                        className="flex w-full items-center gap-4 rounded-2xl p-2 text-left transition-colors hover:bg-accent"
                      >
                        <Poster src={r.poster_url} title={r.title} className={bp === "phone" ? "h-24 w-16" : "h-16 w-11"} />
                        <div className="flex-1">
                          <p className={cn("font-semibold", bp === "phone" && "text-lg")}>{r.title}</p>
                          <p className="text-sm text-muted-foreground">{r.year ?? "Year unknown"}</p>
                        </div>
                        {loadingPick === r.tmdb_id && <Loader2 className="h-5 w-5 animate-spin" />}
                      </button>
                    </li>
                  ))}
                </ul>
                {debounced.length > 1 && !isFetching && results?.results.length === 0 && (
                  <p className="text-sm text-muted-foreground">No matches.</p>
                )}
                <Button variant="link" className="h-11 px-0" onClick={() => { setManual({ title: query, year: "" }); setStep("manual"); }}>
                  Can't find it? Enter it by hand
                </Button>
              </div>
            )}

            {step === "manual" && (
              <div className="space-y-4">
                {status && !status.tmdb && (
                  <p className="rounded-xl bg-mustard/30 p-3 text-sm">Search with posters is coming soon. For now, enter the title by hand. Ratings will still be looked up.</p>
                )}
                {tmdbOn && (
                  <Button variant="ghost" className="h-11 px-2" onClick={() => setStep("search")}>
                    <ArrowLeft className="mr-1 h-4 w-4" /> Back to search
                  </Button>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="m-title">Title</Label>
                  <Input id="m-title" autoFocus className="h-12" value={manual.title} onChange={(e) => setManual({ ...manual, title: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="m-year">Year</Label>
                  <Input id="m-year" inputMode="numeric" className="h-12" value={manual.year} onChange={(e) => setManual({ ...manual, year: e.target.value.replace(/\D/g, "").slice(0, 4) })} />
                </div>
                <Button className="h-12 w-full rounded-full" onClick={toManualConfirm} disabled={!manual.title.trim()}>
                  Continue
                </Button>
              </div>
            )}

            {step === "confirm" && picked && (
              <div className="space-y-5">
                <div className="flex items-center gap-4">
                  <Poster src={picked.poster_url ?? null} title={picked.title} className="h-24 w-16" />
                  <div>
                    <p className="font-display text-2xl font-bold">{picked.title}</p>
                    <p className="text-sm text-muted-foreground">{[picked.year, ...(picked.genres ?? []).slice(0, 3)].filter(Boolean).join(" · ")}</p>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>List</Label>
                  <Select value={listId} onValueChange={setListId}>
                    <SelectTrigger className="h-12"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {lists.map((l) => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Streaming service</Label>
                  <Select value={service} onValueChange={setService}>
                    <SelectTrigger className="h-12"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {serviceOptions.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="a-comment">Comment (optional)</Label>
                  <Textarea id="a-comment" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} />
                </div>
                <div className="flex gap-2">
                  <Button variant="ghost" className="h-12" onClick={() => setStep(tmdbOn ? "search" : "manual")}>Back</Button>
                  <Button className="h-12 flex-1 rounded-full" onClick={save} disabled={saving}>
                    {saving ? "Adding…" : "Add to list"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
