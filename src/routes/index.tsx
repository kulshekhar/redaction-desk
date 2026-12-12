import { createFileRoute } from "@tanstack/react-router";

import { ReviewWorkspace, type ReviewSearch } from "@/components/redaction/ReviewWorkspace";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): ReviewSearch => {
    const out: ReviewSearch = {};
    const caseId = search["case"];
    const a = search["a"];
    const b = search["b"];
    const view = search["view"];
    if (typeof caseId === "string") out.case = caseId;
    if (typeof a === "string") out.a = a;
    if (typeof b === "string") out.b = b;
    if (typeof view === "string") out.view = view;
    return out;
  },
  head: () => ({
    meta: [
      { title: "Review · Redaction Desk" },
      {
        name: "description",
        content:
          "Compare recorded redaction outputs from base and Halo-trained Nemotron on six synthetic documents, and review their disagreements yourself.",
      },
      { property: "og:title", content: "Review · Redaction Desk" },
      {
        property: "og:description",
        content:
          "Compare recorded redaction outputs from base and Halo-trained Nemotron on six synthetic documents.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <ReviewWorkspace
      search={search}
      onChange={(patch) => {
        void navigate({
          to: ".",
          search: (prev) => ({ ...prev, ...patch }),
          replace: true,
          resetScroll: false,
        });
      }}
    />
  );
}
