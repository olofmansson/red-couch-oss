import { mergeCriticsScore } from "./domain";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const TMDB = "https://api.themoviedb.org/3";
const IMG = "https://image.tmdb.org/t/p/w500";

function tmdbKey() {
  return process.env["TMDB_API_KEY"] || null;
}

async function tmdbGet(path: string, params: Record<string, string> = {}) {
  const key = tmdbKey();
  if (!key) throw new Error("TMDB key missing");
  const url = new URL(TMDB + path);
  const headers: Record<string, string> = { accept: "application/json" };
  // Support both v4 read tokens (JWT) and v3 api keys.
  if (key.startsWith("eyJ")) headers["Authorization"] = `Bearer ${key}`;
  else url.searchParams.set("api_key", key);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, { headers });
  if (!res.ok) {
    const body = await res.text();
    console.error(`TMDB ${res.status}: ${body}`);
    throw new Error(`Movie database request failed (${res.status})`);
  }
  return res.json();
}

export const getMediaStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => ({
    tmdb: !!tmdbKey(),
    omdb: !!process.env["OMDB_API_KEY"],
  }));

export const searchTitles = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ query: z.string().min(1).max(200), type: z.enum(["movie", "series"]) }).parse(d))
  .handler(async ({ data }) => {
    if (!tmdbKey()) return { results: [], unavailable: true };
    const path = data.type === "movie" ? "/search/movie" : "/search/tv";
    const json = await tmdbGet(path, { query: data.query, include_adult: "false" });
    const results = (json.results ?? []).slice(0, 10).map((r: any) => {
      const date = (r.release_date ?? r.first_air_date ?? "") as string;
      return {
        tmdb_id: r.id as number,
        title: (r.title ?? r.name) as string,
        year: date ? Number(date.slice(0, 4)) : null,
        poster_url: r.poster_path ? IMG + r.poster_path : null,
      };
    });
    return { results, unavailable: false };
  });

export const getTitleDetails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ tmdb_id: z.number().int(), type: z.enum(["movie", "series"]) }).parse(d))
  .handler(async ({ data }) => {
    const base = data.type === "movie" ? `/movie/${data.tmdb_id}` : `/tv/${data.tmdb_id}`;
    const j = await tmdbGet(base, { append_to_response: "credits,external_ids" });
    const date = (j.release_date ?? j.first_air_date ?? "") as string;
    const cast: string[] = (j.credits?.cast ?? []).slice(0, 20).map((c: { name: string }) => c.name);
    return {
      tmdb_id: data.tmdb_id,
      type: data.type,
      imdb_id: (j.imdb_id ?? j.external_ids?.imdb_id ?? null) as string | null,
      title: (j.title ?? j.name) as string,
      year: date ? Number(date.slice(0, 4)) : null,
      genres: (j.genres ?? []).map((g: { name: string }) => g.name) as string[],
      description: (j.overview ?? null) as string | null,
      poster_url: j.poster_path ? IMG + j.poster_path : null,
      cast_top3: cast.slice(0, 3),
      cast_full: cast,
      seasons: data.type === "series" ? ((j.number_of_seasons ?? null) as number | null) : null,
    };
  });

/** Fetch IMDb + Rotten Tomatoes from OMDb and store on the title. */
export const refreshRatings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ titleId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const key = process.env["OMDB_API_KEY"];
    if (!key) return { ok: false, error: "Ratings key missing" };
    const { data: t, error } = await context.supabase
      .from("titles")
      .select("id, imdb_id, title, year, type, rt_score, rt_score_manual")
      .eq("id", data.titleId)
      .single();
    if (error || !t) return { ok: false, error: "Title not found" };

    const url = new URL("https://www.omdbapi.com/");
    url.searchParams.set("apikey", key);
    if (t.imdb_id) url.searchParams.set("i", t.imdb_id);
    else {
      url.searchParams.set("t", t.title);
      if (t.year) url.searchParams.set("y", String(t.year));
      url.searchParams.set("type", t.type === "movie" ? "movie" : "series");
    }
    const res = await fetch(url);
    if (!res.ok) {
      console.error(`OMDb ${res.status}: ${await res.text()}`);
      return { ok: false, error: `Ratings service failed (${res.status})` };
    }
    const j = (await res.json()) as any;
    const now = new Date().toISOString();
    if (j.Response === "False") {
      await context.supabase.from("titles").update({ ratings_updated_at: now }).eq("id", t.id);
      return { ok: true, found: false };
    }
    const imdb = j.imdbRating && j.imdbRating !== "N/A" ? Number(j.imdbRating) : null;
    const votes = j.imdbVotes && j.imdbVotes !== "N/A" ? Number(String(j.imdbVotes).replace(/,/g, "")) : null;
    const rtEntry = ((j.Ratings as { Source: string; Value: string }[]) ?? []).find((r) => r.Source === "Rotten Tomatoes");
    const rt = rtEntry ? parseInt(rtEntry.Value, 10) : null;
    const patch: { imdb_rating: number | null; imdb_votes: number | null; rt_score: number | null; rt_score_manual: boolean; ratings_updated_at: string; imdb_id?: string } = {
      imdb_rating: imdb,
      imdb_votes: votes,
      ...mergeCriticsScore(rt != null && Number.isFinite(rt) ? rt : null, t),
      ratings_updated_at: now,
    };
    if (!t.imdb_id && typeof j.imdbID === "string") patch.imdb_id = j.imdbID;
    await context.supabase.from("titles").update(patch).eq("id", t.id);
    return { ok: true, found: true };
  });
