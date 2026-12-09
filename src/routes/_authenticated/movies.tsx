import { createFileRoute } from "@tanstack/react-router";
import { TitlesPage } from "@/components/watch/TitlesPage";

export const Route = createFileRoute("/_authenticated/movies")({
  validateSearch: (s: Record<string, unknown>): { list?: string | undefined } => ({ list: typeof s["list"] === "string" ? s["list"] : undefined }),
  head: () => ({
    meta: [
      { title: "Movies — Red Couch" },
      { name: "description", content: "Movies on your watch lists." },
      { property: "og:title", content: "Movies — Red Couch" },
      { property: "og:description", content: "Movies on your watch lists." },
    ],
  }),
  component: MoviesPage,
});

function MoviesPage() {
  const { list } = Route.useSearch();
  return <TitlesPage type="movie" listParam={list} />;
}
