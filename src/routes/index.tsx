import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Red Couch — movies and series to watch" },
      { name: "description", content: "Your shared watch list for movies and series, with ratings and grades." },
      { property: "og:title", content: "Red Couch — movies and series to watch" },
      { property: "og:description", content: "Your shared watch list for movies and series, with ratings and grades." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/movies" });
  },
});
