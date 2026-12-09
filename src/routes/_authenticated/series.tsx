import { createFileRoute } from "@tanstack/react-router";
import { TitlesPage } from "@/components/watch/TitlesPage";

export const Route = createFileRoute("/_authenticated/series")({
  validateSearch: (s: Record<string, unknown>): { list?: string | undefined } => ({ list: typeof s["list"] === "string" ? s["list"] : undefined }),
  head: () => ({
    meta: [
      { title: "Series — Red Couch" },
      { name: "description", content: "Series on your watch lists, tracked season by season." },
      { property: "og:title", content: "Series — Red Couch" },
      { property: "og:description", content: "Series on your watch lists, tracked season by season." },
    ],
  }),
  component: SeriesPage,
});

function SeriesPage() {
  const { list } = Route.useSearch();
  return <TitlesPage type="series" listParam={list} />;
}
