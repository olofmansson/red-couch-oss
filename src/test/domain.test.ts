import { describe, expect, it } from "vitest";
import { canRemoveMember, deriveSeriesStatus, nextSeasonStatus, ratingsAreStale, seasonStatuses } from "@/lib/domain";

describe("series status", () => {
  it("no seasons started is want", () => expect(deriveSeriesStatus([], 5)).toBe("want"));
  it("any season in progress is watching", () => expect(deriveSeriesStatus(["watched", "watched", "watching"], 3)).toBe("watching"));
  it("all seasons watched is finished", () => expect(deriveSeriesStatus(["watched", "watched"], 2)).toBe("finished"));
  it("watched plus not started is partial", () => expect(deriveSeriesStatus(["watched"], 3)).toBe("partial"));
  it("season tap cycles none → watching → watched → none", () => {
    expect(nextSeasonStatus("none")).toBe("watching");
    expect(nextSeasonStatus("watching")).toBe("watched");
    expect(nextSeasonStatus("watched")).toBe("none");
  });
  it("old rows without status count as watched", () =>
    expect(seasonStatuses([{ season_number: 2 }], 3)).toEqual(["none", "watched", "none"]));
});

describe("ratings staleness", () => {
  const now = new Date("2026-11-10T00:00:00Z");
  it("never fetched is stale", () => expect(ratingsAreStale(null, now)).toBe(true));
  it("6 days old is fresh", () => expect(ratingsAreStale("2026-11-04T00:00:00Z", now)).toBe(false));
  it("8 days old is stale", () => expect(ratingsAreStale("2026-11-02T00:00:00Z", now)).toBe(true));
});

describe("last member rule", () => {
  it("cannot remove the only signed-up member", () => {
    expect(canRemoveMember([{ id: "a", user_id: "u1" }, { id: "b", user_id: null }], "a")).toBe(false);
  });
  it("can remove a member when another signed-up member remains", () => {
    expect(canRemoveMember([{ id: "a", user_id: "u1" }, { id: "b", user_id: "u2" }], "a")).toBe(true);
  });
});

import { pickActiveList } from "@/lib/domain";
describe("active list", () => {
  const ls = [{ id: "a" }, { id: "b" }, { id: "c" }];
  it("URL list wins", () => expect(pickActiveList(ls, "c", "b")?.id).toBe("c"));
  it("default used without URL list", () => expect(pickActiveList(ls, undefined, "b")?.id).toBe("b"));
  it("stale default falls back to first", () => expect(pickActiveList(ls, undefined, "zzz")?.id).toBe("a"));
});

import { SEASON_LABEL, STATUS_LABEL } from "@/lib/domain";
describe("watch status wording", () => {
  it("not-started season reads To watch", () => expect(SEASON_LABEL.none).toBe("To watch"));
  it("not-started series reads To watch", () => expect(STATUS_LABEL.want).toBe("To watch"));
});

import { progressToken } from "@/lib/domain";
describe("progress pill", () => {
  const t = (s: string) => progressToken(s.split("") .map((c) => (c === "w" ? "watching" : c === "d" ? "watched" : "none")));
  it("nothing seen", () => expect(t("nnnnnn")).toEqual({ status: "want", label: "6 seasons" }));
  it("one in progress", () => expect(t("dwnnnn").label).toBe("S2 / 6"));
  it("adjacent in progress", () => expect(t("wwnnnn").label).toBe("S1–2 / 6"));
  it("two apart", () => expect(t("wnwnnn").label).toBe("S1, S3 / 6"));
  it("three apart", () => expect(t("wnwnwn").label).toBe("3 in progress / 6"));
  it("partly watched", () => expect(t("dddnnn")).toEqual({ status: "partial", label: "3/6" }));
  it("all watched", () => expect(t("dddddd")).toEqual({ status: "finished", label: "All 6" }));
  it("unknown count", () => expect(progressToken([]).label).toBe(""));
});

import { mergeCriticsScore } from "@/lib/domain";
describe("tomatometer merge", () => {
  it("fetched value replaces hand-typed", () => expect(mergeCriticsScore(91, { rt_score: 70, rt_score_manual: true })).toEqual({ rt_score: 91, rt_score_manual: false }));
  it("hand-typed survives empty fetch", () => expect(mergeCriticsScore(null, { rt_score: 70, rt_score_manual: true })).toEqual({ rt_score: 70, rt_score_manual: true }));
  it("fetched value cleared when gone", () => expect(mergeCriticsScore(null, { rt_score: 80, rt_score_manual: false })).toEqual({ rt_score: null, rt_score_manual: false }));
});

import { GRADE_LABEL } from "@/lib/domain";
describe("grade names", () => {
  it("bad is thumbs down", () => expect(GRADE_LABEL.bad).toBe("Thumbs down"));
  it("ok is thumbs up", () => expect(GRADE_LABEL.ok).toBe("Thumbs up"));
  it("good is double thumbs up", () => expect(GRADE_LABEL.good).toBe("Double thumbs up"));
});

import { imdbUrl, rtUrl } from "@/lib/domain";
describe("external links", () => {
  it("imdb uses id when known", () => expect(imdbUrl({ title: "X", year: 2000, imdb_id: "tt123" })).toBe("https://www.imdb.com/title/tt123/"));
  it("imdb falls back to search", () => expect(imdbUrl({ title: "The Graduate", year: 1967, imdb_id: null })).toBe("https://www.imdb.com/find/?q=The%20Graduate%201967"));
  it("rt searches by title", () => expect(rtUrl({ title: "Friends", year: 1994, imdb_id: "tt1" })).toBe("https://www.rottentomatoes.com/search?search=Friends"));
});

import { matchesView } from "@/lib/domain";
describe("Watching tab", () => {
  const base = { watched: false, series_status: "want" as const };
  it("shows a series with a season in progress", () => {
    expect(matchesView({ ...base, list_title_seasons: [{ status: "watched" }, { status: "watching" }] }, "series", "watching")).toBe(true);
  });
  it("hides partly watched and finished series", () => {
    expect(matchesView({ ...base, list_title_seasons: [{ status: "watched" }] }, "series", "watching")).toBe(false);
    expect(matchesView({ ...base, list_title_seasons: [] }, "series", "watching")).toBe(false);
  });
  it("never shows movies", () => {
    expect(matchesView({ ...base, watched: false }, "movie", "watching")).toBe(false);
  });
});
