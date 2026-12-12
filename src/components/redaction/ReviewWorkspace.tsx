import { useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { cases, disagreements, isPaneKey, prepareCase, type PaneKey } from "@/lib/redaction";

import { CompareView } from "./CompareView";
import { DisagreementView } from "./DisagreementView";
import { useReviewState } from "./review-state";

export interface ReviewSearch {
  case?: string;
  a?: string;
  b?: string;
  view?: string;
}

const DEFAULT_CASE = "fresh-14-dispatch";

interface TourStep {
  caseId: string;
  a: PaneKey;
  b: PaneKey;
  title: string;
  body: string;
}

const TOUR: TourStep[] = [
  {
    caseId: "fresh-14-dispatch",
    a: "base",
    b: "M50",
    title: "Training recovered two secrets",
    body: "The base model masks nothing in this relay. Trained M50 covers the maintenance account and its password verifier, and leaves the queue and result codes readable.",
  },
  {
    caseId: "fresh-02-key-escrow",
    a: "M50",
    b: "M50_T",
    title: "Tracer’s miss exposes the passphrase",
    body: "M50 alone masks the vault passcode. The combination masks only what both systems flag, and Tracer flags nothing here, so the passphrase is visible again.",
  },
  {
    caseId: "fresh-04-copy-supply",
    a: "tracer",
    b: "M50",
    title: "Tracer masks two harmless values",
    body: "Nothing in this print order needs redacting. Tracer still masks the public SKU and the fictional sample phone number; M50 leaves the document intact.",
  },
];

export function ReviewWorkspace({
  search,
  onChange,
}: {
  search: ReviewSearch;
  onChange: (patch: ReviewSearch) => void;
}) {
  const { reveal, setReveal, tourStep, startTour, setTourStep, exitTour } = useReviewState();

  const [mobilePane, setMobilePane] = useState<"a" | "b">("a");

  const record =
    cases.find((c) => c.id === search.case) ?? cases.find((c) => c.id === DEFAULT_CASE) ?? cases[0];
  if (!record) return null;
  const prep = prepareCase(record);
  const a: PaneKey = isPaneKey(search.a) ? search.a : "base";
  const b: PaneKey = isPaneKey(search.b) ? search.b : "M50";
  const view = search.view === "disagreements" ? "disagreements" : "compare";
  const step = tourStep !== null ? TOUR[tourStep] : undefined;

  const goToStep = (index: number) => {
    const next = TOUR[index];
    if (!next) return;
    setTourStep(index);
    onChange({ case: next.caseId, a: next.a, b: next.b, view: "compare" });
  };

  const selectCase = (id: string) => {
    if (tourStep !== null) exitTour();
    onChange({ case: id });
  };

  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pt-4 pb-6 lg:px-6">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-rule pb-3">
        <div className="min-w-0">
          <p className="eyebrow text-primary">Recorded outputs · Synthetic cases</p>
          <h1 className="mt-1 text-lg font-semibold tracking-tight text-balance sm:text-xl">
            What would you redact before sharing this document?
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {tourStep === null && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                startTour();
                const first = TOUR[0];
                if (first)
                  onChange({ case: first.caseId, a: first.a, b: first.b, view: "compare" });
              }}
            >
              Start walkthrough
            </Button>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              id="reveal-reference"
              role="switch"
              aria-checked={reveal}
              aria-labelledby="reveal-reference-label"
              onClick={() => setReveal(!reveal)}
              className={cn(
                "inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent p-0.5 transition-colors",
                reveal ? "bg-primary" : "bg-input",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "block size-3.5 rounded-full bg-paper shadow-xs transition-transform",
                  reveal ? "translate-x-4" : "translate-x-0",
                )}
              />
            </button>
            <label
              id="reveal-reference-label"
              htmlFor="reveal-reference"
              className="cursor-pointer text-sm font-medium"
            >
              Reveal reference
            </label>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-x-6 gap-y-3 lg:grid-cols-[13.5rem_minmax(0,1fr)]">
        <nav aria-label="Cases" className="hidden lg:block">
          <p className="eyebrow mb-2 text-muted-foreground">Cases</p>
          <ol className="border-t border-rule">
            {cases.map((c, index) => {
              const selected = c.id === record.id;
              const p = prepareCase(c);
              const disputed = disagreements(p.masks.M50, p.masks.tracer).length;
              return (
                <li key={c.id} className="border-b border-rule">
                  <button
                    type="button"
                    aria-current={selected ? "true" : undefined}
                    onClick={() => selectCase(c.id)}
                    className={cn(
                      "grid w-full cursor-pointer grid-cols-[1.5rem_minmax(0,1fr)] items-baseline gap-x-1 border-l-2 py-2 pr-2 pl-2 text-left transition-colors",
                      selected
                        ? "border-primary bg-accent/60"
                        : "border-transparent hover:bg-secondary",
                    )}
                  >
                    <span className="text-xs text-muted-foreground">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="text-sm font-semibold text-foreground">{c.title}</span>
                    <span className="col-start-2 text-xs text-muted-foreground">
                      {view === "disagreements"
                        ? disputed === 0
                          ? "No disagreements"
                          : `${disputed} ${disputed === 1 ? "disagreement" : "disagreements"}`
                        : reveal
                          ? c.label
                          : `${p.length} characters`}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="lg:hidden">
          <label htmlFor="case-picker" className="eyebrow text-muted-foreground">
            Case
          </label>
          <select
            id="case-picker"
            value={record.id}
            onChange={(event) => selectCase(event.target.value)}
            className="mt-1 w-full cursor-pointer rounded-md border border-input bg-paper px-3 py-2 text-sm font-semibold"
          >
            {cases.map((c, index) => (
              <option key={c.id} value={c.id}>
                {String(index + 1).padStart(2, "0")} · {c.title}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b border-rule">
            <div role="tablist" aria-label="Workspace view" className="flex gap-5">
              {(
                [
                  ["compare", "Compare outputs"],
                  ["disagreements", "Review disagreements"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={view === key}
                  onClick={() => {
                    if (key === "disagreements" && tourStep !== null) exitTour();
                    onChange({ view: key });
                  }}
                  className={cn(
                    "-mb-px cursor-pointer border-b-2 pt-1 pb-2 text-sm font-semibold transition-colors",
                    view === key
                      ? "border-primary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="hidden pb-2 text-xs text-muted-foreground sm:block">
              {record.title} · fictional document
            </p>
          </div>

          {step && tourStep !== null && (
            <section
              aria-label="Walkthrough"
              className="mt-3 grid gap-x-6 gap-y-2 rounded-md border border-primary/40 bg-accent/50 px-4 py-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
            >
              <div aria-live="polite" className="min-w-0">
                <p className="eyebrow text-accent-foreground">
                  Walkthrough · {tourStep + 1} of {TOUR.length} · Reference shown
                </p>
                <p className="mt-0.5 text-sm">
                  <span className="font-semibold">{step.title}.</span> {step.body}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={tourStep === 0}
                  onClick={() => goToStep(tourStep - 1)}
                >
                  Back
                </Button>
                {tourStep < TOUR.length - 1 ? (
                  <Button size="sm" onClick={() => goToStep(tourStep + 1)}>
                    Next
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => {
                      exitTour();
                      onChange({ view: "disagreements" });
                    }}
                  >
                    Review disagreements
                  </Button>
                )}
                <Button variant="ghost" size="sm" onClick={exitTour}>
                  Exit
                </Button>
              </div>
            </section>
          )}

          <div className="mt-3" role="tabpanel">
            {view === "compare" ? (
              <CompareView
                key={record.id}
                prep={prep}
                a={a}
                b={b}
                reveal={reveal}
                mobilePane={mobilePane}
                onMobilePane={setMobilePane}
                onPanes={onChange}
              />
            ) : (
              <DisagreementView key={record.id} prep={prep} />
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
