import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Grade, SeasonStatus, SeriesStatus, TitleType } from "./domain";
import { deriveSeriesStatus } from "./domain";

export interface Title {
  id: string;
  type: TitleType;
  tmdb_id: number | null;
  imdb_id: string | null;
  title: string;
  year: number | null;
  genres: string[];
  description: string | null;
  poster_url: string | null;
  cast_top3: string[];
  cast_full: string[];
  seasons: number | null;
  imdb_rating: number | null;
  imdb_votes: number | null;
  rt_score: number | null;
  rt_audience_score: number | null;
  rt_score_manual: boolean;
  ratings_updated_at: string | null;
}

export interface ListTitle {
  id: string;
  list_id: string;
  title_id: string;
  service: string;
  watched: boolean;
  watched_at: string | null;
  grade: Grade | null;
  comment: string | null;
  comment_edited_by: string | null;
  comment_edited_at: string | null;
  series_status: SeriesStatus;
  added_at: string;
  titles: Title;
  list_title_seasons: { season_number: number; status?: string }[];
}

export interface Member {
  id: string;
  list_id: string;
  user_id: string | null;
  invited_email: string;
}
export interface List {
  id: string;
  name: string;
  created_at: string;
  list_members: Member[];
}
export interface Profile {
  id: string;
  email: string;
  display_name: string | null;
  theme: string;
  default_list_id: string | null;
  hidden_columns: { movies: string[]; series: string[] };
}
export interface Service {
  id: string;
  name: string;
  sort_order: number;
}

export const keys = {
  me: ["me"] as const,
  profiles: ["profiles"] as const,
  lists: ["lists"] as const,
  services: ["services"] as const,
  listTitles: (listId: string) => ["list-titles", listId] as const,
};

async function uid() {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Not signed in");
  return data.user.id;
}

export function useMe() {
  return useQuery({
    queryKey: keys.me,
    queryFn: async () => {
      const id = await uid();
      const { data, error } = await supabase.from("profiles").select("*").eq("id", id).single();
      if (error) throw error;
      return data as unknown as Profile;
    },
  });
}

export function useProfiles() {
  return useQuery({
    queryKey: keys.profiles,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, email, display_name");
      if (error) throw error;
      return data as Pick<Profile, "id" | "email" | "display_name">[];
    },
  });
}

export function useLists() {
  return useQuery({
    queryKey: keys.lists,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lists")
        .select("id, name, created_at, list_members(id, list_id, user_id, invited_email)")
        .order("created_at");
      if (error) throw error;
      return data as List[];
    },
  });
}

export function useServices() {
  return useQuery({
    queryKey: keys.services,
    queryFn: async () => {
      const { data, error } = await supabase.from("services").select("id, name, sort_order").order("sort_order");
      if (error) throw error;
      return data as Service[];
    },
  });
}

export function useListTitles(listId: string | undefined) {
  return useQuery({
    queryKey: keys.listTitles(listId ?? "none"),
    enabled: !!listId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("list_titles")
        .select("*, titles(*), list_title_seasons(season_number, status)")
        .eq("list_id", listId!);
      if (error) throw error;
      return data as unknown as ListTitle[];
    },
  });
}

/* ---------- list title mutations (optimistic) ---------- */

export type ListTitlePatch = Partial<
  Pick<ListTitle, "service" | "watched" | "watched_at" | "grade" | "comment" | "series_status">
>;

export function useUpdateListTitle(listId: string) {
  const qc = useQueryClient();
  const key = keys.listTitles(listId);
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: ListTitlePatch }) => {
      const row: ListTitlePatch & { comment_edited_by?: string; comment_edited_at?: string } = { ...patch };
      if ("comment" in patch) {
        row.comment_edited_by = await uid();
        row.comment_edited_at = new Date().toISOString();
      }
      const { error } = await supabase.from("list_titles").update(row).eq("id", id);
      if (error) throw error;
    },
    onMutate: async ({ id, patch }) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<ListTitle[]>(key);
      qc.setQueryData<ListTitle[]>(key, (old) => old?.map((r) => (r.id === id ? { ...r, ...patch } : r)));
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(key, ctx.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
}

/** Hand-entered Rotten Tomatoes audience score (Popcornmeter), shared on the title. */
export function useSetAudienceScore(listId: string) {
  const qc = useQueryClient();
  const key = keys.listTitles(listId);
  return useMutation({
    mutationFn: async ({ titleId, score }: { titleId: string; score: number | null }) => {
      const { error } = await supabase.from("titles").update({ rt_audience_score: score }).eq("id", titleId);
      if (error) throw error;
    },
    onMutate: async ({ titleId, score }) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<ListTitle[]>(key);
      qc.setQueryData<ListTitle[]>(key, (old) =>
        old?.map((r) => (r.title_id === titleId ? { ...r, titles: { ...r.titles, rt_audience_score: score } } : r)),
      );
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(key, ctx.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
}

/** Hand-entered Tomatometer, used when the ratings service has none. */
export function useSetCriticsScore(listId: string) {
  const qc = useQueryClient();
  const key = keys.listTitles(listId);
  return useMutation({
    mutationFn: async ({ titleId, score }: { titleId: string; score: number | null }) => {
      const { error } = await supabase.from("titles").update({ rt_score: score, rt_score_manual: score != null }).eq("id", titleId);
      if (error) throw error;
    },
    onMutate: async ({ titleId, score }) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<ListTitle[]>(key);
      qc.setQueryData<ListTitle[]>(key, (old) =>
        old?.map((r) => (r.title_id === titleId ? { ...r, titles: { ...r.titles, rt_score: score, rt_score_manual: score != null } } : r)),
      );
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(key, ctx.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
}

function applySeason(rows: ListTitle["list_title_seasons"], season: number, status: SeasonStatus) {
  const rest = rows.filter((s) => s.season_number !== season);
  return status === "none" ? rest : [...rest, { season_number: season, status }];
}

export function useSetSeasonStatus(listId: string) {
  const qc = useQueryClient();
  const key = keys.listTitles(listId);
  return useMutation({
    mutationFn: async ({ item, season, status }: { item: ListTitle; season: number; status: SeasonStatus }) => {
      if (status === "none") {
        const { error } = await supabase.from("list_title_seasons").delete().eq("list_title_id", item.id).eq("season_number", season);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("list_title_seasons")
          .upsert({ list_title_id: item.id, season_number: season, status }, { onConflict: "list_title_id,season_number" });
        if (error) throw error;
      }
      const next = applySeason(item.list_title_seasons, season, status);
      const s = deriveSeriesStatus(next.map((r) => (r.status ?? "watched") as SeasonStatus), item.titles.seasons);
      await supabase.from("list_titles").update({ series_status: s }).eq("id", item.id);
    },
    onMutate: async ({ item, season, status }) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<ListTitle[]>(key);
      qc.setQueryData<ListTitle[]>(key, (old) =>
        old?.map((r) => {
          if (r.id !== item.id) return r;
          const seasons = applySeason(r.list_title_seasons, season, status);
          return { ...r, list_title_seasons: seasons, series_status: deriveSeriesStatus(seasons.map((x) => (x.status ?? "watched") as SeasonStatus), r.titles.seasons) };
        }),
      );
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(key, ctx.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
}

export function useSetAllSeasons(listId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ item, status }: { item: ListTitle; status: SeasonStatus }) => {
      await supabase.from("list_title_seasons").delete().eq("list_title_id", item.id);
      const total = item.titles.seasons ?? 0;
      if (status !== "none" && total > 0) {
        await supabase
          .from("list_title_seasons")
          .insert(Array.from({ length: total }, (_, i) => ({ list_title_id: item.id, season_number: i + 1, status })));
      }
      const s = status === "none" || total === 0 ? "want" : status === "watched" ? "finished" : "watching";
      await supabase.from("list_titles").update({ series_status: s }).eq("id", item.id);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.listTitles(listId) }),
  });
}

export function useRemoveListTitle(listId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("list_titles").delete().eq("id", id);
      if (error) throw error;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.listTitles(listId) }),
  });
}

export interface NewTitleInput {
  type: TitleType;
  tmdb_id?: number | null;
  imdb_id?: string | null;
  title: string;
  year?: number | null;
  genres?: string[];
  description?: string | null;
  poster_url?: string | null;
  cast_top3?: string[];
  cast_full?: string[];
  seasons?: number | null;
}

export async function addTitleToList(input: NewTitleInput, listId: string, service: string, comment: string) {
  const me = await uid();
  let titleId: string | undefined;
  if (input.tmdb_id) {
    const { data } = await supabase
      .from("titles")
      .select("id")
      .eq("type", input.type)
      .eq("tmdb_id", input.tmdb_id)
      .maybeSingle();
    titleId = data?.id;
  }
  if (!titleId) {
    // No read-back: a new hand-entered title is only visible once it's on a list.
    const id = crypto.randomUUID();
    const { error } = await supabase.from("titles").insert({ ...input, id, created_by: me });
    if (error) throw error;
    titleId = id;
  }
  const row: { list_id: string; title_id: string; service: string; comment?: string; comment_edited_by?: string; comment_edited_at?: string } = {
    list_id: listId,
    title_id: titleId,
    service,
  };
  if (comment.trim()) {
    row.comment = comment.trim();
    row.comment_edited_by = me;
    row.comment_edited_at = new Date().toISOString();
  }
  const { error } = await supabase.from("list_titles").insert(row);
  if (error) {
    if (error.code === "23505") throw new Error("That title is already in this list.");
    throw error;
  }
  return titleId;
}

export function useSetDefaultList() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (listId: string | null) => {
      const id = await uid();
      const { error } = await supabase.from("profiles").update({ default_list_id: listId }).eq("id", id);
      if (error) throw error;
    },
    onMutate: async (listId) => {
      await qc.cancelQueries({ queryKey: keys.me });
      const prev = qc.getQueryData<Profile>(keys.me);
      if (prev) qc.setQueryData<Profile>(keys.me, { ...prev, default_list_id: listId });
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(keys.me, ctx.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.me }),
  });
}
