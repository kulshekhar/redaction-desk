import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  MASK_CHAR,
  PANE_META,
  humanMask,
  itemMasked,
  pendingItems,
  referenceKind,
  reviewItems,
  scoreMask,
  sharedErrors,
  sliceText,
  splitAt,
  type Decision,
  type Outcome,
  type Prepared,
  type ReviewItem,
  type Span,
} from "@/lib/redaction";

import { Seg, type SegStyle, type Tone } from "./Seg";
import { useReviewState } from "./review-state";

const KEY_ESCROW_ID = "fresh-02-key-escrow";
const NO_DECISIONS: Record<string, Decision> = {};

type Ref = "required" | "harmless" | "none";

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

const REF_LABEL: Record<Ref, string> = {
  required: "required secret",
  harmless: "harmless value",
  none: "not required",
};

/** Who decided an interval, what that means, and (with the reference) how it turned out. */
function describe(item: ReviewItem, decision: Decision | undefined, reveal: boolean, ref: Ref) {
  const shared = item.kind === "shared";
  const undecided = !shared && decision === undefined;
  const masked = itemMasked(item, decision);
  const who = decision !== undefined ? "You" : shared ? "Inherited" : "Undecided";
  const text =
    decision === undefined
      ? shared
        ? "Both models mask this. It stays masked unless you choose Keep."
        : "Nothing is assumed until you choose."
      : decision === "redact"
        ? shared
          ? "You confirm the mask."
          : "You redact this."
        : shared
          ? "You keep this visible, overruling both models."
          : "You keep this visible.";
  let outcome = "";
  let tone: Tone | undefined;
  if (reveal) {
    outcome = `Reference: ${REF_LABEL[ref]}`;
    if (!undecided) {
      if (masked) {
        outcome += ref === "required" ? " — protected." : " — unnecessary masking.";
        tone = ref === "required" ? "protect" : "excess";
        if (shared && ref !== "required") outcome += " Both models were wrong here.";
      } else {
        outcome += ref === "required" ? " — exposed." : " — correctly kept.";
        tone = ref === "required" ? "exposed" : "protect";
        if (shared && ref !== "required") outcome += " You corrected both models.";
      }
    } else outcome += ".";
  }
  return { who, text, outcome, tone, masked, undecided };
}

export function DisagreementView({
  prep,
  revealLocked,
  lockHint,
  onReveal,
}: {
  prep: Prepared;
  /** True while a blind round still has undecided spans; the parent owns the rule. */
  revealLocked: boolean;
  lockHint: string;
  onReveal: () => void;
}) {
  const { revealReview: reveal, decisions, decide, resetCase } = useReviewState();
  const [active, setActive] = useState<string | null>(null);
  const caseId = prep.record.id;
  const m50 = prep.masks.M50;
  const tracer = prep.masks.tracer;

  // Derived from the two character masks only.
  const items = useMemo(() => reviewItems(m50, tracer), [m50, tracer]);
  const disputeCount = items.filter((item) => item.kind === "dispute").length;
  const sharedCount = items.length - disputeCount;

  const mine = decisions[caseId] ?? NO_DECISIONS;
  const undecided = pendingItems(items, mine).length;
  const humanCount = items.filter((item) => mine[item.key] !== undefined).length;
  const userMask = useMemo(() => humanMask(prep.length, items, mine), [prep, items, mine]);
  const bothWrong = reveal ? sharedErrors(prep, items, mine) : [];

  const segments = useMemo(() => {
    const groups: Span[][] = [items.map((item): Span => [item.start, item.end])];
    if (reveal) for (const entity of prep.record.entities) groups.push(entity.content_spans);
    return splitAt(prep.length, groups);
  }, [items, reveal, prep]);

  const refAt = (start: number): Ref => referenceKind(prep, start, start + 1);

  const itemStyle = (item: ReviewItem, n: number, start: number): SegStyle => {
    const decision = mine[item.key];
    const human = decision !== undefined;
    const masked = itemMasked(item, decision);
    if (item.kind === "dispute" && !human)
      return { kind: "undecided", masked: false, tag: `#${n} Undecided` };
    if (!reveal)
      return { kind: masked ? "mask" : "kept", masked, tag: human ? `#${n} You` : `#${n} Models` };
    const who = human ? "You: " : "";
    const required = refAt(start) === "required";
    if (masked)
      return required
        ? { kind: "protected", masked, tag: `#${n} ${who}protected`, tone: "protect" }
        : { kind: "excess", masked, tag: `#${n} ${who}unnecessary`, tone: "excess" };
    return required
      ? { kind: "exposed", masked, tag: `#${n} ${who}exposed`, tone: "exposed" }
      : { kind: "benign", masked, tag: `#${n} ${who}kept`, tone: "protect" };
  };

  const summary = [
    `${disputeCount} ${disputeCount === 1 ? "disagreement" : "disagreements"}`,
    `${sharedCount} shared ${sharedCount === 1 ? "mask" : "masks"}`,
    `${humanCount} decided by you`,
    ...(disputeCount > 0 ? [`${undecided} undecided`] : []),
  ].join(" · ");

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-sm text-muted-foreground" data-testid="dispute-summary">
          <span className="font-semibold text-foreground">Trained M50 vs PII-Tracer.</span>{" "}
          {summary}
        </p>
        <Button
          variant="outline"
          size="sm"
          disabled={humanCount === 0}
          onClick={() => resetCase(caseId)}
        >
          Reset decisions
        </Button>
      </div>

      <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <section
          aria-label="Your preview"
          className="flex min-w-0 flex-col self-start rounded-md border border-rule bg-paper shadow-xs"
        >
          <header className="flex items-center justify-between gap-2 border-b border-rule px-3 py-2">
            <h2 className="text-sm font-semibold">Your preview</h2>
            <span className="text-xs text-muted-foreground">
              {humanCount === 0 ? "No decisions of yours yet" : `${humanCount} decided by you`}
            </span>
          </header>
          <div className="doc flex-1 px-4 py-3 sm:px-5 sm:py-4" data-testid="doc-preview">
            {segments.map(([start, end]) => {
              const index = items.findIndex((item) => item.start <= start && start < item.end);
              const item = index >= 0 ? items[index] : undefined;
              const source = sliceText(prep.src, start, end);
              if (item) {
                const style = itemStyle(item, index + 1, start);
                const info = describe(item, mine[item.key], false, "none");
                return (
                  <Seg
                    key={start}
                    text={style.masked ? MASK_CHAR.repeat(end - start) : source}
                    src={style.masked ? source : undefined}
                    {...style}
                    active={active === item.key}
                    label={`Span ${index + 1}, ${
                      item.kind === "shared"
                        ? "masked by both Trained M50 and PII-Tracer"
                        : `flagged only by ${item.flaggedBy === "a" ? "Trained M50" : "PII-Tracer"}`
                    }. ${info.who}: ${info.text}`}
                    onHover={(on) => setActive(on ? item.key : null)}
                    onPin={() => {
                      document.getElementById(`item-${item.key}`)?.scrollIntoView({
                        block: "nearest",
                      });
                    }}
                  />
                );
              }
              if (reveal && refAt(start) === "required") {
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
              if (reveal && refAt(start) === "harmless") {
                return <Seg key={start} text={source} kind="benign" masked={false} />;
              }
              return <span key={start}>{source}</span>;
            })}
          </div>
          <p className="border-t border-rule px-3 py-2 text-xs text-muted-foreground">
            Recorded model outputs are never changed. Only this preview follows your decisions.
          </p>
        </section>

        <div className="min-w-0">
          {disputeCount === 0 && (
            <div
              className="mb-2.5 rounded-md border border-rule bg-paper px-4 py-3"
              data-testid="zero-disagreements"
            >
              <h2 className="text-sm font-semibold">No disagreements here</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Trained M50 and PII-Tracer mask exactly the same characters in this document.
                Agreement is not proof they are right: you can still overrule a shared mask below.
              </p>
              {caseId !== KEY_ESCROW_ID && (
                <p className="mt-2 text-sm">
                  <Link
                    to="/"
                    search={{ case: KEY_ESCROW_ID, view: "disagreements" }}
                    resetScroll={false}
                    className="font-medium text-primary underline underline-offset-4"
                  >
                    Open Key escrow, where the two systems disagree
                  </Link>
                </p>
              )}
            </div>
          )}

          <ol className="grid gap-2" aria-label="Spans to review">
            {items.map((item, i) => {
              const decision = mine[item.key];
              const info = describe(
                item,
                decision,
                reveal,
                referenceKind(prep, item.start, item.end),
              );
              const by = item.flaggedBy === "a" ? "M50" : "tracer";
              const notBy = item.flaggedBy === "a" ? "tracer" : "M50";
              return (
                <li
                  key={item.key}
                  id={`item-${item.key}`}
                  data-testid={`item-${i + 1}`}
                  data-decided-by={
                    decision !== undefined ? "you" : item.kind === "shared" ? "models" : "nobody"
                  }
                  onMouseEnter={() => setActive(item.key)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(item.key)}
                  onBlur={() => setActive(null)}
                  className={cn(
                    "rounded-md border border-l-[3px] bg-paper px-3.5 py-2.5",
                    active === item.key ? "border-primary" : "border-rule",
                    decision !== undefined
                      ? "border-l-primary"
                      : item.kind === "shared"
                        ? "border-l-rule"
                        : "border-l-ink",
                  )}
                >
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5">
                    <div className="min-w-0">
                      <p className="eyebrow text-muted-foreground">
                        #{i + 1} ·{" "}
                        {item.kind === "shared" ? (
                          "Both models mask"
                        ) : (
                          <>
                            <span className="text-foreground">{PANE_META[by].short} masks</span> ·{" "}
                            {PANE_META[notBy].short} keeps
                          </>
                        )}
                      </p>
                      <p className="mt-1 font-mono text-[0.8125rem] leading-snug break-all whitespace-pre-wrap">
                        {sliceText(prep.src, item.start, item.end)}
                      </p>
                    </div>
                    <div
                      role="group"
                      aria-label={`Decision for span ${i + 1}`}
                      className="inline-flex rounded-md border border-input p-0.5"
                    >
                      {(["redact", "keep"] as Decision[]).map((option) => (
                        <button
                          key={option}
                          type="button"
                          aria-pressed={decision === option}
                          onClick={() =>
                            decide(caseId, item.key, decision === option ? null : option)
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
                  </div>
                  <p
                    className="mt-1.5 text-xs text-muted-foreground"
                    data-testid={`verdict-${i + 1}`}
                  >
                    <span
                      className={cn(
                        "mr-1.5 rounded-sm px-1.5 py-0.5 text-[0.625rem] font-semibold tracking-wide uppercase",
                        decision !== undefined
                          ? "bg-primary text-primary-foreground"
                          : "bg-secondary text-foreground",
                      )}
                    >
                      {info.who}
                    </span>
                    {info.text}
                    {info.outcome && (
                      <span
                        className={cn(
                          "ml-1",
                          info.tone && "font-medium",
                          info.tone === "protect" && "text-accent-foreground",
                          info.tone === "exposed" && "text-exposed",
                          info.tone === "excess" && "text-excess-ink",
                        )}
                      >
                        {info.outcome}
                      </span>
                    )}
                  </p>
                </li>
              );
            })}
          </ol>

          <section
            aria-label="Compare to reference"
            className="mt-3 rounded-md border border-rule bg-paper"
            data-testid="reference-compare"
          >
            {reveal ? (
              <>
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
                {bothWrong.length > 0 && (
                  <div className="border-t border-rule px-3 py-2.5" data-testid="both-wrong">
                    <p className="eyebrow text-excess-ink">Both models were wrong</p>
                    <ul className="mt-1 grid gap-1 text-sm">
                      {bothWrong.map(({ item, corrected }) => (
                        <li key={item.key}>
                          <span className="font-mono text-[0.8125rem] break-all">
                            {sliceText(prep.src, item.start, item.end)}
                          </span>{" "}
                          is not a secret, yet Trained M50 and PII-Tracer both mask it.{" "}
                          {corrected ? (
                            <span className="font-medium text-accent-foreground">
                              You corrected it: it stays readable in your version.
                            </span>
                          ) : (
                            <span className="font-medium text-excess-ink">
                              It is still masked in your version. Choose Keep on #
                              {items.indexOf(item) + 1} to correct it.
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
                <p className="text-sm text-muted-foreground">
                  {revealLocked
                    ? `Reference locked for this blind round. ${lockHint}.`
                    : "Reference hidden. Decide first, then compare your result with the reference."}
                </p>
                <Button variant="outline" size="sm" disabled={revealLocked} onClick={onReveal}>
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
