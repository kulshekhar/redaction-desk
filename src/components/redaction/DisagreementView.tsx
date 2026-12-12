import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  MASK_CHAR,
  PANE_META,
  disagreements,
  maskRuns,
  scoreMask,
  sliceText,
  splitAt,
  type Dispute,
  type Outcome,
  type Prepared,
  type Span,
} from "@/lib/redaction";

import { Seg, type SegStyle } from "./Seg";
import { useReviewState, type Decision } from "./review-state";

const KEY_ESCROW_ID = "fresh-02-key-escrow";

function OutcomeCells({ outcome }: { outcome: Outcome }) {
  const exposed = outcome.required - outcome.protectedCount;
  return (
    <>
      <td className="px-3 py-1.5">
        {outcome.required === 0 ? (
          "No secrets required"
        ) : (
          <span className="font-medium text-accent-foreground">
            {outcome.protectedCount} / {outcome.required}
          </span>
        )}
      </td>
      <td className={cn("px-3 py-1.5", exposed > 0 && "font-medium text-exposed")}>
        {outcome.required === 0 ? "–" : exposed}
      </td>
      <td className={cn("px-3 py-1.5", outcome.excess.length > 0 && "font-medium text-excess-ink")}>
        {outcome.excess.length}
      </td>
    </>
  );
}

export function DisagreementView({ prep }: { prep: Prepared }) {
  const { reveal, setReveal, decisions, decide, resetCase } = useReviewState();
  const [active, setActive] = useState<string | null>(null);
  const caseId = prep.record.id;
  const m50 = prep.masks.M50;
  const tracer = prep.masks.tracer;

  // Derived from the two character masks only.
  const disputes = useMemo(() => disagreements(m50, tracer), [m50, tracer]);
  const common = useMemo(() => m50.map((on, i) => on && tracer[i] === true), [m50, tracer]);
  const commonRuns = useMemo(() => maskRuns(common), [common]);

  const mine = decisions[caseId] ?? {};
  const undecided = disputes.filter((d) => mine[d.key] === undefined).length;
  const decidedCount = disputes.length - undecided;

  const userMask = useMemo(() => {
    const mask = common.slice();
    for (const d of disputes) {
      if (mine[d.key] === "redact") for (let i = d.start; i < d.end; i++) mask[i] = true;
    }
    return mask;
  }, [common, disputes, mine]);

  const segments = useMemo(() => {
    const groups: Span[][] = [commonRuns, disputes.map((d): Span => [d.start, d.end])];
    if (reveal) for (const entity of prep.record.entities) groups.push(entity.content_spans);
    return splitAt(prep.length, groups);
  }, [commonRuns, disputes, reveal, prep]);

  const referenceOf = (start: number): "required" | "harmless" | "none" => {
    if (prep.mandatory[start] === true) return "required";
    return (prep.entityAt[start] ?? -1) >= 0 ? "harmless" : "none";
  };

  const disputeStyle = (d: Dispute, n: number, start: number): SegStyle => {
    const decision = mine[d.key];
    const ref = referenceOf(start);
    if (decision === undefined) {
      return {
        kind: "undecided",
        masked: false,
        tag: reveal
          ? `#${n} Undecided · ${ref === "required" ? "required" : "not required"}`
          : `#${n} Undecided`,
      };
    }
    if (!reveal) {
      return decision === "redact"
        ? { kind: "mask", masked: true, tag: `#${n} Redact` }
        : { kind: "kept", masked: false, tag: `#${n} Keep` };
    }
    if (decision === "redact") {
      return ref === "required"
        ? { kind: "protected", masked: true, tag: `#${n} Protected`, tone: "protect" }
        : { kind: "excess", masked: true, tag: `#${n} Unnecessary`, tone: "excess" };
    }
    return ref === "required"
      ? { kind: "exposed", masked: false, tag: `#${n} Exposed`, tone: "exposed" }
      : { kind: "benign", masked: false, tag: `#${n} Kept`, tone: "protect" };
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-sm text-muted-foreground" data-testid="dispute-summary">
          <span className="font-semibold text-foreground">Trained M50 vs PII-Tracer.</span>{" "}
          {disputes.length === 0
            ? "No disagreements in this case."
            : `${disputes.length} ${disputes.length === 1 ? "disagreement" : "disagreements"} · ${decidedCount} decided · ${undecided} undecided`}
        </p>
        <Button
          variant="outline"
          size="sm"
          disabled={decidedCount === 0}
          onClick={() => resetCase(caseId)}
        >
          Reset decisions
        </Button>
      </div>

      <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <section
          aria-label="Your preview"
          className="flex min-w-0 flex-col rounded-md border border-rule bg-paper shadow-xs"
        >
          <header className="flex items-center justify-between gap-2 border-b border-rule px-3 py-2">
            <h2 className="text-sm font-semibold">Your preview</h2>
            <span className="text-xs text-muted-foreground">
              {commonRuns.length} shared {commonRuns.length === 1 ? "mask" : "masks"} kept
            </span>
          </header>
          <div className="doc flex-1 px-5 py-4" data-testid="doc-preview">
            {segments.map(([start, end]) => {
              const index = disputes.findIndex((d) => d.start <= start && start < d.end);
              const dispute = index >= 0 ? disputes[index] : undefined;
              const source = sliceText(prep.src, start, end);
              if (dispute) {
                const style = disputeStyle(dispute, index + 1, start);
                return (
                  <Seg
                    key={start}
                    text={style.masked ? MASK_CHAR.repeat(end - start) : source}
                    {...style}
                    active={active === dispute.key}
                    label={`Disagreement ${index + 1}, flagged only by ${dispute.flaggedBy === "a" ? "Trained M50" : "PII-Tracer"}. ${mine[dispute.key] === undefined ? "Undecided" : mine[dispute.key] === "redact" ? "You chose Redact" : "You chose Keep"}.`}
                    onHover={(on) => setActive(on ? dispute.key : null)}
                    onPin={() => {
                      document.getElementById(`dispute-${dispute.key}`)?.scrollIntoView({
                        block: "nearest",
                      });
                    }}
                  />
                );
              }
              if (common[start] === true) {
                const required = referenceOf(start) === "required";
                const style: SegStyle = !reveal
                  ? { kind: "mask", masked: true }
                  : required
                    ? { kind: "protected", masked: true, tag: "Protected", tone: "protect" }
                    : { kind: "excess", masked: true, tag: "Unnecessary", tone: "excess" };
                return (
                  <Seg
                    key={start}
                    text={MASK_CHAR.repeat(end - start)}
                    {...style}
                    label="Masked by both Trained M50 and PII-Tracer"
                  />
                );
              }
              if (reveal && referenceOf(start) === "required") {
                return (
                  <Seg
                    key={start}
                    text={source}
                    kind="exposed"
                    masked={false}
                    tag="Missed by both"
                    tone="exposed"
                  />
                );
              }
              if (reveal && referenceOf(start) === "harmless") {
                return (
                  <Seg key={start} text={source} kind="benign" masked={false} tag="Harmless" />
                );
              }
              return <span key={start}>{source}</span>;
            })}
          </div>
        </section>

        <div className="min-w-0">
          {disputes.length === 0 ? (
            <div
              className="rounded-md border border-rule bg-paper px-4 py-4"
              data-testid="zero-disagreements"
            >
              <h2 className="text-sm font-semibold">Nothing to decide here</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Trained M50 and PII-Tracer mask exactly the same characters in this document, so
                there is no disputed text. Agreement is not proof that nothing was missed.
              </p>
              <p className="mt-3 text-sm">
                {caseId === KEY_ESCROW_ID ? null : (
                  <Link
                    to="/"
                    search={{ case: KEY_ESCROW_ID, view: "disagreements" }}
                    resetScroll={false}
                    className="font-medium text-primary underline underline-offset-4"
                  >
                    Open Key escrow, where the two systems disagree
                  </Link>
                )}
              </p>
            </div>
          ) : (
            <ol className="grid gap-2.5" aria-label="Disagreements">
              {disputes.map((d, i) => {
                const decision = mine[d.key];
                const ref = referenceOf(d.start);
                const by = d.flaggedBy === "a" ? "M50" : "tracer";
                const notBy = d.flaggedBy === "a" ? "tracer" : "M50";
                return (
                  <li
                    key={d.key}
                    id={`dispute-${d.key}`}
                    data-testid={`dispute-${i + 1}`}
                    onMouseEnter={() => setActive(d.key)}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => setActive(d.key)}
                    onBlur={() => setActive(null)}
                    className={cn(
                      "rounded-md border bg-paper px-4 py-3",
                      active === d.key ? "border-primary" : "border-rule",
                    )}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <p className="eyebrow text-muted-foreground">
                        #{i + 1} · characters {d.start}–{d.end}
                      </p>
                      <p className="text-xs text-foreground">
                        <span className="font-semibold">{PANE_META[by].short} masks</span> ·{" "}
                        {PANE_META[notBy].short} keeps
                      </p>
                    </div>
                    <p className="mt-1.5 rounded-sm bg-secondary px-2 py-1 font-mono text-[0.8125rem] leading-snug break-all whitespace-pre-wrap">
                      {sliceText(prep.src, d.start, d.end)}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2">
                      <div
                        role="group"
                        aria-label={`Decision for disagreement ${i + 1}`}
                        className="inline-flex rounded-md border border-input p-0.5"
                      >
                        {(["redact", "keep"] as Decision[]).map((option) => (
                          <button
                            key={option}
                            type="button"
                            aria-pressed={decision === option}
                            onClick={() =>
                              decide(caseId, d.key, decision === option ? null : option)
                            }
                            className={cn(
                              "cursor-pointer rounded-sm px-3 py-1 text-sm font-medium transition-colors",
                              decision === option
                                ? "bg-ink text-paper"
                                : "text-foreground hover:bg-secondary",
                            )}
                          >
                            {option === "redact" ? "Redact" : "Keep"}
                          </button>
                        ))}
                      </div>
                      <p className="text-xs text-muted-foreground" data-testid={`verdict-${i + 1}`}>
                        {decision === undefined
                          ? "Undecided — nothing is assumed."
                          : !reveal
                            ? decision === "redact"
                              ? "You redact this."
                              : "You keep this visible."
                            : null}
                        {reveal && (
                          <span
                            className={cn(
                              decision !== undefined && "font-medium",
                              decision === "redact" &&
                                ref === "required" &&
                                "text-accent-foreground",
                              decision === "keep" && ref !== "required" && "text-accent-foreground",
                              decision === "keep" && ref === "required" && "text-exposed",
                              decision === "redact" && ref !== "required" && "text-excess-ink",
                            )}
                          >
                            {decision === undefined ? " " : ""}
                            Reference:{" "}
                            {ref === "required"
                              ? "required secret"
                              : ref === "harmless"
                                ? "harmless value"
                                : "not required"}
                            {decision === "redact" &&
                              (ref === "required" ? " — protected." : " — unnecessary masking.")}
                            {decision === "keep" &&
                              (ref === "required" ? " — exposed." : " — correctly kept.")}
                            {decision === undefined && "."}
                          </span>
                        )}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}

          <section
            aria-label="Compare to reference"
            className="mt-3 rounded-md border border-rule bg-paper"
            data-testid="reference-compare"
          >
            {reveal ? (
              <table className="w-full text-left text-sm">
                <caption className="eyebrow border-b border-rule px-3 py-2 text-left text-primary">
                  Against the reference
                </caption>
                <thead className="text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-1.5 font-medium">
                      Result
                    </th>
                    <th scope="col" className="px-3 py-1.5 font-medium">
                      Fully protected
                    </th>
                    <th scope="col" className="px-3 py-1.5 font-medium">
                      Exposed
                    </th>
                    <th scope="col" className="px-3 py-1.5 font-medium">
                      Unnecessary masks
                    </th>
                  </tr>
                </thead>
                <tbody className="[&_tr]:border-t [&_tr]:border-rule">
                  <tr data-testid="row-you">
                    <th scope="row" className="px-3 py-1.5 font-semibold">
                      Yours
                    </th>
                    {undecided > 0 ? (
                      <td colSpan={3} className="px-3 py-1.5 text-muted-foreground">
                        Pending — {undecided} {undecided === 1 ? "span" : "spans"} undecided.
                        Nothing is assumed for them.
                      </td>
                    ) : (
                      <OutcomeCells outcome={scoreMask(prep, userMask)} />
                    )}
                  </tr>
                  <tr data-testid="row-m50">
                    <th scope="row" className="px-3 py-1.5 font-medium">
                      Trained M50
                    </th>
                    <OutcomeCells outcome={scoreMask(prep, m50)} />
                  </tr>
                  <tr data-testid="row-tracer">
                    <th scope="row" className="px-3 py-1.5 font-medium">
                      PII-Tracer
                    </th>
                    <OutcomeCells outcome={scoreMask(prep, tracer)} />
                  </tr>
                </tbody>
              </table>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
                <p className="text-sm text-muted-foreground">
                  Reference hidden. Decide first, then compare your result with the reference.
                </p>
                <Button variant="outline" size="sm" onClick={() => setReveal(true)}>
                  Compare to reference
                </Button>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
