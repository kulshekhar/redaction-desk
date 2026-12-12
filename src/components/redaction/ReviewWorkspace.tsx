import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  cases,
  disagreements,
  humanMask,
  isPaneKey,
  pendingItems,
  revealAllowed,
  prepareCase,
  reviewItems,
  scoreMask,
  type Outcome,
  type PaneKey,
} from "@/lib/redaction";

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

/** Blind cases offered after the walkthrough. Neither is shown during it. */
const CHALLENGES: { caseId: string; body: string }[] = [
  {
    caseId: "fresh-08-network-clinic",
    body: "You have not seen this document, and the reference is hidden. Choose Redact or Keep for each marked span, then reveal how you did against Trained M50 and PII-Tracer.",
  },
  {
    caseId: "fresh-07-permit-counter",
    body: "One more, still blind. Here the models agree on most masks, and agreement is not always right: you can overrule a shared mask with Keep.",
  },
];

function outcomeText(outcome: Outcome): string {
  const extra = `${outcome.excess.length} unnecessary ${outcome.excess.length === 1 ? "mask" : "masks"}`;
  return outcome.required === 0
    ? `no secrets required, ${extra}`
    : `${outcome.protectedCount} of ${outcome.required} secrets fully protected, ${extra}`;
}

function Achievement({ className }: { className?: string }) {
  return (
    <section
      aria-label="What training achieved"
      data-testid="achievement"
      className={cn(
        "mt-2.5 grid-cols-1 gap-x-8 gap-y-1 rounded-md border border-l-[3px] border-rule border-l-primary bg-paper px-3.5 py-2 md:py-2.5 lg:mt-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center",
        className,
      )}
    >
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground md:text-[0.9375rem]">
          We trained Nemotron to recognize what should stay private.
        </p>
        <p className="mt-0.5 text-sm font-semibold md:hidden">
          <span className="font-medium text-muted-foreground">RedactionBench R-Score:</span>{" "}
          <span className="whitespace-nowrap">
            0.24653 <span aria-hidden="true">→</span>
            <span className="sr-only">to</span> <span className="text-primary">0.65093</span>
          </span>{" "}
          <span className="text-xs font-normal whitespace-nowrap text-muted-foreground">
            standalone M50
          </span>
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          +164% relative improvement · 200 documents · All 11 categories improved ·{" "}
          <Link
            to="/results"
            className="font-medium whitespace-nowrap text-primary underline underline-offset-4"
          >
            <span className="md:hidden">Results &amp; method</span>
            <span className="hidden md:inline">See the evidence in Results &amp; method</span>
          </Link>
        </p>
      </div>
      <p className="hidden text-right md:block">
        <span className="eyebrow block text-muted-foreground">
          RedactionBench R-Score · Base → standalone M50
        </span>
        <span className="text-lg font-semibold whitespace-nowrap">
          0.24653 <span aria-hidden="true">→</span>
          <span className="sr-only">to</span> <span className="text-primary">0.65093</span>
        </span>
      </p>
    </section>
  );
}

export function ReviewWorkspace({
  search,
  onChange,
}: {
  search: ReviewSearch;
  onChange: (patch: ReviewSearch) => void;
}) {
  const {
    revealCompare,
    setRevealCompare,
    revealReview,
    setRevealReview,
    decisions,
    tourStep,
    startTour,
    setTourStep,
    exitTour,
    challenge,
    startChallenge,
    exitChallenge,
    completedChallenges,
    completeChallenge,
  } = useReviewState();

  const [mobilePane, setMobilePane] = useState<"a" | "b">("a");

  const record =
    cases.find((c) => c.id === search.case) ?? cases.find((c) => c.id === DEFAULT_CASE) ?? cases[0];
  if (!record) return null;
  const prep = prepareCase(record);
  const a: PaneKey = isPaneKey(search.a) ? search.a : "base";
  const b: PaneKey = isPaneKey(search.b) ? search.b : "M50";
  const view = search.view === "disagreements" ? "disagreements" : "compare";
  const step = tourStep !== null ? TOUR[tourStep] : undefined;
  // Compare opens with the reference on; review stays blind until the reviewer reveals it.
  const reveal = view === "compare" ? revealCompare : revealReview;
  const setReveal = view === "compare" ? setRevealCompare : setRevealReview;

  const trial = challenge !== null ? CHALLENGES[challenge] : undefined;
  const trialActive = trial !== undefined && trial.caseId === record.id && view === "disagreements";
  const nextTrial = challenge !== null ? CHALLENGES[challenge + 1] : undefined;
  const nextTrialCase = nextTrial ? cases.find((c) => c.id === nextTrial.caseId) : undefined;
  const items = reviewItems(prep.masks.M50, prep.masks.tracer);
  const mine = decisions[record.id] ?? {};
  const pending = pendingItems(items, mine).length;

  // One rule for every reveal control while a blind round is running.
  const revealLocked = trialActive && !revealReview && !revealAllowed(items, mine);
  const changeReveal = (next: boolean) => {
    if (next && revealLocked) return;
    setReveal(next);
    if (next && trialActive && challenge !== null) completeChallenge(challenge);
  };
  const lockHint = `Decide ${pending} more ${pending === 1 ? "span" : "spans"} to reveal the reference`;
  // During the walkthrough and the blind rounds, outcome labels of cases still to be played stay hidden.
  const guided = tourStep !== null || challenge !== null;
  const labelHidden = (id: string) => {
    const round = CHALLENGES.findIndex((c) => c.caseId === id);
    return guided && round >= 0 && !completedChallenges.includes(round);
  };

  const openChallenge = (index: number) => {
    const next = CHALLENGES[index];
    if (!next) return;
    startChallenge(index);
    onChange({ case: next.caseId, view: "disagreements" });
  };

  const goToStep = (index: number) => {
    const next = TOUR[index];
    if (!next) return;
    setTourStep(index);
    onChange({ case: next.caseId, a: next.a, b: next.b, view: "compare" });
  };

  const selectCase = (id: string) => {
    if (tourStep !== null) exitTour();
    if (challenge !== null) exitChallenge();
    onChange({ case: id });
  };

  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pt-4 pb-6 lg:px-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 border-b border-rule pb-2.5 lg:grid-cols-[minmax(0,1fr)_auto_auto] lg:items-end lg:gap-y-1 lg:pb-3">
        <p className="eyebrow min-w-0 text-primary max-sm:text-[0.625rem]">
          Recorded outputs · Synthetic cases
        </p>
        <h1 className="col-span-2 row-start-2 text-sm font-semibold tracking-tight text-balance sm:text-xl lg:col-span-1">
          What would you redact before sharing this document?
        </h1>
        {tourStep === null && (
          <Button
            variant="outline"
            size="sm"
            className="hidden lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:inline-flex"
            onClick={() => {
              startTour();
              const first = TOUR[0];
              if (first) onChange({ case: first.caseId, a: first.a, b: first.b, view: "compare" });
            }}
          >
            Start walkthrough
          </Button>
        )}
        <div className="col-start-2 row-start-1 flex items-center gap-2 lg:col-start-3 lg:row-span-2 lg:h-8">
          <button
            type="button"
            id="reveal-reference"
            role="switch"
            aria-checked={reveal}
            aria-labelledby="reveal-reference-label"
            disabled={revealLocked}
            title={revealLocked ? lockHint : undefined}
            onClick={() => changeReveal(!reveal)}
            className={cn(
              "inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent p-0.5 transition-colors disabled:cursor-not-allowed disabled:opacity-50",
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
            className="cursor-pointer text-xs font-medium whitespace-nowrap sm:text-sm"
          >
            <span className="max-sm:sr-only">Reveal </span>
            <span className="max-sm:capitalize">reference</span>
          </label>
        </div>
      </div>

      <Achievement className={tourStep !== null || trialActive ? "hidden lg:grid" : "grid"} />

      <div className="mt-2.5 grid gap-x-6 gap-y-2 lg:mt-3 lg:grid-cols-[13.5rem_minmax(0,1fr)]">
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
                        : reveal && !labelHidden(c.id)
                          ? c.label
                          : `${p.length} characters`}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 lg:hidden">
          <select
            id="case-picker"
            aria-label="Case"
            value={record.id}
            onChange={(event) => selectCase(event.target.value)}
            className="w-full min-w-0 cursor-pointer rounded-md border border-input bg-paper px-3 py-2 text-sm font-semibold"
          >
            {cases.map((c, index) => (
              <option key={c.id} value={c.id}>
                {String(index + 1).padStart(2, "0")} · {c.title}
              </option>
            ))}
          </select>
          {tourStep === null && (
            <Button
              variant="outline"
              className="h-auto"
              onClick={() => {
                startTour();
                const first = TOUR[0];
                if (first)
                  onChange({ case: first.caseId, a: first.a, b: first.b, view: "compare" });
              }}
            >
              Walkthrough
            </Button>
          )}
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
                    if (key === "compare" && challenge !== null) exitChallenge();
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
                  <Button size="sm" onClick={() => openChallenge(0)}>
                    Try it yourself
                  </Button>
                )}
                <Button variant="ghost" size="sm" onClick={exitTour}>
                  Exit
                </Button>
              </div>
            </section>
          )}

          {trialActive && trial && challenge !== null && (
            <section
              aria-label="Try it yourself"
              data-testid="challenge"
              className="mt-3 grid gap-x-6 gap-y-2 rounded-md border border-primary/40 bg-accent/50 px-4 py-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
            >
              <div aria-live="polite" className="min-w-0">
                <p className="eyebrow text-accent-foreground">
                  Try it yourself · {challenge + 1} of {CHALLENGES.length} ·{" "}
                  {revealReview ? "Reference shown" : "Reference hidden"}
                </p>
                {revealReview ? (
                  <p className="mt-0.5 text-sm" data-testid="challenge-result">
                    {pending > 0 ? (
                      <span className="font-semibold">
                        Your result is pending: {pending} {pending === 1 ? "span" : "spans"}{" "}
                        undecided.{" "}
                      </span>
                    ) : (
                      <span className="font-semibold">
                        You: {outcomeText(scoreMask(prep, humanMask(prep.length, items, mine)))}
                        .{" "}
                      </span>
                    )}
                    Trained M50: {outcomeText(scoreMask(prep, prep.masks.M50))}. PII-Tracer:{" "}
                    {outcomeText(scoreMask(prep, prep.masks.tracer))}.
                  </p>
                ) : (
                  <p className="mt-0.5 text-sm">
                    <span className="font-semibold">Your turn: {record.title}.</span> {trial.body}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!revealReview ? (
                  <Button
                    size="sm"
                    disabled={revealLocked}
                    title={pending > 0 ? "Decide every undecided span first" : undefined}
                    onClick={() => changeReveal(true)}
                  >
                    {pending > 0 ? `Decide ${pending} more to reveal` : "Reveal how I did"}
                  </Button>
                ) : nextTrial && nextTrialCase ? (
                  <Button size="sm" onClick={() => openChallenge(challenge + 1)}>
                    Next: {nextTrialCase.title}
                  </Button>
                ) : null}
                <Button variant="ghost" size="sm" onClick={exitChallenge}>
                  {revealReview && !nextTrial ? "Finish" : "Exit"}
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
              <DisagreementView
                key={record.id}
                prep={prep}
                revealLocked={revealLocked}
                lockHint={lockHint}
                onReveal={() => changeReveal(true)}
              />
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
