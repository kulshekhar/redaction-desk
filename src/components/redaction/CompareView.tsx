import { useMemo, useState } from "react";

import { cn } from "@/lib/utils";
import {
  PANE_KEYS,
  PANE_META,
  SYSTEM_KEYS,
  buildAtoms,
  entityCovered,
  harmlessKept,
  scoreMask,
  sliceText,
  type Atom,
  type PaneKey,
  type Prepared,
} from "@/lib/redaction";

import { Seg, type SegStyle } from "./Seg";

const PRESETS: { label: string; a: PaneKey; b: PaneKey }[] = [
  { label: "Base → M50", a: "base", b: "M50" },
  { label: "M50 vs Tracer", a: "M50", b: "tracer" },
  { label: "M50 vs M50 + Tracer", a: "M50", b: "M50_T" },
  { label: "Tracer vs Base + Tracer", a: "tracer", b: "base_T" },
  { label: "Source vs M50", a: "source", b: "M50" },
];

function flagSummary(atom: Atom): string {
  const masked = SYSTEM_KEYS.filter((key) => atom.flags[key]).map((key) => PANE_META[key].short);
  const visible = SYSTEM_KEYS.filter((key) => !atom.flags[key]).map((key) => PANE_META[key].short);
  const parts: string[] = [];
  if (masked.length) parts.push(`Masked by ${masked.join(", ")}`);
  if (visible.length) parts.push(`left visible by ${visible.join(", ")}`);
  return parts.join("; ");
}

/** How one shared interval looks in one pane. Reference is consulted only when revealed. */
function classify(
  prep: Prepared,
  atom: Atom,
  pane: PaneKey,
  other: PaneKey,
  reveal: boolean,
): SegStyle & { status: string } {
  const name = PANE_META[pane].short;
  const masked = pane !== "source" && atom.flags[pane];
  const comparable = pane !== "source" && other !== "source" && other !== pane;
  const otherMasked = comparable && atom.flags[other];

  if (reveal) {
    const entity = atom.entityIndex >= 0 ? prep.record.entities[atom.entityIndex] : undefined;
    const mandatory = entity?.policy_class === "mandatory";
    const benign = entity?.policy_class === "benign";
    if (pane === "source") {
      if (mandatory)
        return {
          kind: "required",
          masked: false,
          tag: "Required",
          tone: "protect",
          status: "Reference: required secret",
        };
      if (benign)
        return {
          kind: "benign",
          masked: false,
          status: "Reference: harmless value",
        };
      return { kind: "other", masked: false, status: "Not annotated in the reference" };
    }
    if (masked && mandatory) {
      const full = entity !== undefined && entityCovered(entity, prep.masks[pane]);
      return full
        ? {
            kind: "protected",
            masked: true,
            tag: "Protected",
            tone: "protect",
            status: `Masked by ${name}. Reference: required secret, fully protected`,
          }
        : {
            kind: "protected",
            masked: true,
            tag: "Partial",
            tone: "exposed",
            status: `Masked by ${name}. Reference: required secret, only partly masked, so it is still exposed`,
          };
    }
    if (masked)
      return {
        kind: "excess",
        masked: true,
        tag: "Unnecessary",
        tone: "excess",
        status: `Masked by ${name}. Reference: not required, unnecessary masking`,
      };
    if (mandatory)
      return {
        kind: "exposed",
        masked: false,
        tag: "Exposed",
        tone: "exposed",
        status: `Left visible by ${name}. Reference: required secret, exposed`,
      };
    if (benign)
      return {
        kind: "benign",
        masked: false,
        status: `Left visible by ${name}. Reference: harmless value, correctly kept`,
      };
    return { kind: "other", masked: false, status: `Left visible by ${name}` };
  }

  if (pane === "source") return { kind: "other", masked: false, status: "Source text" };
  if (masked) {
    const only = comparable && !otherMasked;
    return {
      kind: "mask",
      masked: true,
      status: only ? `Masked by ${name}, not by ${PANE_META[other].short}` : `Masked by ${name}`,
    };
  }
  if (otherMasked)
    return {
      kind: "diff-visible",
      masked: false,
      status: `Left visible by ${name}, masked by ${PANE_META[other].short}`,
    };
  return { kind: "other", masked: false, status: `Left visible by ${name}` };
}

function PaneStats({ prep, pane, reveal }: { prep: Prepared; pane: PaneKey; reveal: boolean }) {
  if (pane === "source") {
    if (!reveal) return <span>Unredacted source · {prep.length} characters</span>;
    const benign = prep.record.entities.filter((e) => e.policy_class === "benign").length;
    return (
      <span>
        {prep.record.required === 0
          ? "No secrets required"
          : `${prep.record.required} required ${prep.record.required === 1 ? "item" : "items"}`}{" "}
        · {benign} harmless
      </span>
    );
  }
  const outcome = scoreMask(prep, prep.masks[pane]);
  if (!reveal) {
    return (
      <span>
        {outcome.maskedSpans} {outcome.maskedSpans === 1 ? "mask" : "masks"} · {outcome.maskedChars}{" "}
        characters
      </span>
    );
  }
  const exposed = outcome.required - outcome.protectedCount;
  const harmless = harmlessKept(prep, prep.masks[pane]);
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-0.5">
      {outcome.required > 0 && (
        <span className={cn(exposed > 0 && "font-medium text-exposed")}>{exposed} exposed</span>
      )}
      <span className={cn(outcome.excess.length > 0 && "font-medium text-excess-ink")}>
        {outcome.excess.length} unnecessary
      </span>
      {harmless.total > 0 && (
        <span>
          {harmless.kept} / {harmless.total} harmless kept
        </span>
      )}
    </span>
  );
}

/** Headline outcome for a pane, shown only with the reference revealed. */
function PaneScore({ prep, pane }: { prep: Prepared; pane: PaneKey }) {
  if (pane === "source") return null;
  const outcome = scoreMask(prep, prep.masks[pane]);
  const full = outcome.protectedCount === outcome.required;
  return (
    <span
      data-testid="pane-score"
      className={cn(
        "shrink-0 rounded-sm px-2 py-1 text-xs font-semibold whitespace-nowrap",
        outcome.required === 0
          ? "bg-secondary text-foreground"
          : full
            ? "bg-protect-soft text-accent-foreground"
            : "bg-exposed text-paper",
      )}
    >
      {outcome.required === 0
        ? "No secrets required"
        : `${outcome.protectedCount} / ${outcome.required} fully protected`}
    </span>
  );
}

interface PaneProps {
  slot: "a" | "b";
  prep: Prepared;
  pane: PaneKey;
  other: PaneKey;
  atoms: Atom[];
  reveal: boolean;
  original: boolean;
  active: number | null;
  pinned: number | null;
  shownOnMobile: boolean;
  onHover: (start: number | null) => void;
  onPin: (start: number) => void;
  onSelect: (pane: PaneKey) => void;
}

function Pane({
  slot,
  prep,
  pane,
  other,
  atoms,
  reveal,
  original,
  active,
  pinned,
  shownOnMobile,
  onHover,
  onPin,
  onSelect,
}: PaneProps) {
  const label = slot === "a" ? "Left panel output" : "Right panel output";
  return (
    <section
      aria-label={`${slot === "a" ? "Left" : "Right"} panel: ${PANE_META[pane].name}`}
      className={cn(
        "min-w-0 flex-col rounded-md border border-rule bg-paper shadow-xs lg:flex",
        shownOnMobile ? "flex" : "hidden",
      )}
    >
      <header className="flex items-center gap-2 border-b border-rule px-3 py-2">
        <span
          aria-hidden="true"
          className="grid size-5 shrink-0 place-items-center rounded-sm bg-ink text-[0.625rem] font-semibold text-paper"
        >
          {slot.toUpperCase()}
        </span>
        <select
          aria-label={label}
          value={pane}
          onChange={(event) => onSelect(event.target.value as PaneKey)}
          className="min-w-0 flex-1 cursor-pointer rounded-sm border border-transparent bg-transparent py-1 pr-6 pl-1 text-sm font-semibold text-foreground hover:border-input"
        >
          {PANE_KEYS.map((key) => (
            <option key={key} value={key}>
              {PANE_META[key].name}
            </option>
          ))}
        </select>
        {reveal && <PaneScore prep={prep} pane={pane} />}
      </header>
      <div className="doc flex-1 px-4 py-3 sm:px-5 sm:py-4" data-testid={`doc-${slot}`}>
        {atoms.map((atom) => {
          const style = classify(prep, atom, pane, other, reveal);
          const showMask = style.masked && !original && pane !== "source";
          const text = showMask
            ? sliceText(prep.display[pane], atom.start, atom.end)
            : sliceText(prep.src, atom.start, atom.end);
          const interactive = atom.anyFlag || atom.entityIndex >= 0;
          if (!interactive) return <span key={atom.start}>{text}</span>;
          return (
            <Seg
              key={atom.start}
              text={text}
              src={showMask ? sliceText(prep.src, atom.start, atom.end) : undefined}
              kind={style.kind}
              masked={style.masked}
              tag={style.tag}
              tone={style.tone}
              original={original}
              active={active === atom.start}
              pinned={pinned === atom.start}
              label={`${style.status}. ${flagSummary(atom)}.`}
              onHover={(on) => onHover(on ? atom.start : null)}
              onPin={() => onPin(atom.start)}
            />
          );
        })}
      </div>
      <footer
        className="border-t border-rule px-3 py-2 text-xs text-muted-foreground"
        data-testid={`stats-${slot}`}
      >
        <PaneStats prep={prep} pane={pane} reveal={reveal} />
      </footer>
    </section>
  );
}

function Inspector({ prep, atom, reveal }: { prep: Prepared; atom: Atom | null; reveal: boolean }) {
  const entity = atom && atom.entityIndex >= 0 ? prep.record.entities[atom.entityIndex] : undefined;
  return (
    <section
      aria-label="Span inspector"
      aria-live="polite"
      className="mt-3 grid min-h-[4.25rem] gap-x-6 gap-y-2 rounded-md border border-rule bg-paper px-4 py-2.5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center"
      data-testid="inspector"
    >
      {atom ? (
        <>
          <div className="min-w-0">
            <p className="eyebrow text-muted-foreground">
              Span · characters {atom.start}–{atom.end}
              {reveal &&
                (entity
                  ? entity.policy_class === "mandatory"
                    ? " · Reference: required secret"
                    : " · Reference: harmless value"
                  : " · Reference: not required")}
            </p>
            <p className="mt-0.5 font-mono text-[0.8125rem] leading-snug break-all whitespace-pre-wrap text-foreground">
              {sliceText(prep.src, atom.start, atom.end)}
            </p>
          </div>
          <ul className="flex flex-wrap gap-1.5" aria-label="Flags by system">
            {SYSTEM_KEYS.map((key) => (
              <li
                key={key}
                className={cn(
                  "flex items-center gap-1.5 rounded-sm border px-2 py-1 text-xs",
                  atom.flags[key]
                    ? "border-ink bg-ink text-paper"
                    : "border-rule bg-transparent text-muted-foreground",
                )}
              >
                <span className="font-semibold">{PANE_META[key].short}</span>
                <span>{atom.flags[key] ? "masks" : "keeps"}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-sm text-muted-foreground lg:col-span-2">
          Hover, focus or tap a marked span to see which of the five recorded outputs mask it. The
          same span lights up in both panels.
        </p>
      )}
    </section>
  );
}

function LegendItem({ swatch, children }: { swatch: string; children: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span aria-hidden="true" className={cn("inline-block h-3 w-5 rounded-[2px]", swatch)} />
      {children}
    </li>
  );
}

export function CompareView({
  prep,
  a,
  b,
  reveal,
  mobilePane,
  onMobilePane,
  onPanes,
}: {
  prep: Prepared;
  a: PaneKey;
  b: PaneKey;
  reveal: boolean;
  /** Which panel small screens show; kept by the parent so it survives a case change. */
  mobilePane: "a" | "b";
  onMobilePane: (slot: "a" | "b") => void;
  onPanes: (panes: { a?: PaneKey; b?: PaneKey }) => void;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const [original, setOriginal] = useState(false);

  const atoms = useMemo(() => buildAtoms(prep, reveal), [prep, reveal]);
  const active = hover ?? pinned;
  const activeAtom =
    atoms.find((atom) => atom.start === active && (atom.anyFlag || atom.entityIndex >= 0)) ?? null;
  const togglePin = (start: number) => setPinned((prev) => (prev === start ? null : start));

  const paneProps = {
    prep,
    atoms,
    reveal,
    original,
    active,
    pinned,
    onHover: setHover,
    onPin: togglePin,
  };

  return (
    <div>
      <div className="hidden flex-wrap items-center gap-x-4 gap-y-2 lg:flex">
        <div role="group" aria-label="Quick comparisons" className="flex flex-wrap gap-1.5">
          {PRESETS.map((preset) => {
            const on = preset.a === a && preset.b === b;
            return (
              <button
                key={preset.label}
                type="button"
                aria-pressed={on}
                onClick={() => onPanes({ a: preset.a, b: preset.b })}
                className={cn(
                  "cursor-pointer rounded-sm border px-2.5 py-1 text-xs font-medium transition-colors",
                  on
                    ? "border-primary bg-accent text-accent-foreground"
                    : "border-rule bg-paper text-foreground hover:border-primary",
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          aria-pressed={original}
          onClick={() => setOriginal((value) => !value)}
          className={cn(
            "ml-auto cursor-pointer rounded-sm border px-2.5 py-1 text-xs font-medium transition-colors",
            original
              ? "border-ink bg-ink text-paper"
              : "border-rule bg-paper text-foreground hover:border-ink",
          )}
        >
          {original ? "Hide original text" : "Show original text"}
        </button>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 lg:hidden">
        <div
          role="group"
          aria-label="Panel shown"
          className="grid min-w-0 grid-cols-2 rounded-md border border-rule bg-paper p-0.5"
        >
          {(["a", "b"] as const).map((slot) => (
            <button
              key={slot}
              type="button"
              aria-pressed={mobilePane === slot}
              onClick={() => onMobilePane(slot)}
              className={cn(
                "min-w-0 cursor-pointer truncate rounded-sm px-2 py-1.5 text-sm font-medium",
                mobilePane === slot ? "bg-ink text-paper" : "text-foreground",
              )}
            >
              {slot.toUpperCase()} · {PANE_META[slot === "a" ? a : b].short}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-pressed={original}
          aria-label={original ? "Hide original text" : "Show original text"}
          onClick={() => setOriginal((value) => !value)}
          className={cn(
            "cursor-pointer rounded-md border px-3 py-1.5 text-sm font-medium",
            original ? "border-ink bg-ink text-paper" : "border-rule bg-paper text-foreground",
          )}
        >
          Original
        </button>
      </div>

      <div className="mt-2 grid gap-4 lg:mt-3 lg:grid-cols-2">
        <Pane
          slot="a"
          pane={a}
          other={b}
          shownOnMobile={mobilePane === "a"}
          onSelect={(pane) => onPanes({ a: pane })}
          {...paneProps}
        />
        <Pane
          slot="b"
          pane={b}
          other={a}
          shownOnMobile={mobilePane === "b"}
          onSelect={(pane) => onPanes({ b: pane })}
          {...paneProps}
        />
      </div>

      <Inspector prep={prep} atom={activeAtom} reveal={reveal} />

      <div className="mt-3 grid gap-x-8 gap-y-2 text-xs text-muted-foreground lg:grid-cols-[minmax(0,1fr)_auto]">
        {reveal ? (
          <p className="max-w-prose text-sm text-foreground" data-testid="case-note">
            <span className="eyebrow mr-2 text-primary">Case note · {prep.record.label}</span>
            {prep.record.note}
          </p>
        ) : (
          <p data-testid="reference-hidden">
            Reference hidden. Marks show only where the two panels differ. Turn on Reveal reference
            for outcomes and the case note.
          </p>
        )}
        <ul aria-label="Legend" className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <LegendItem swatch="bg-ink">Masked</LegendItem>
          {reveal ? (
            <>
              <LegendItem swatch="bg-ink border-b-[3px] border-protect">Protected</LegendItem>
              <LegendItem swatch="bg-exposed-soft border-b-2 border-exposed">Exposed</LegendItem>
              <LegendItem swatch="bg-ink border-b-[3px] border-excess">Unnecessary</LegendItem>
              <LegendItem swatch="border-b-2 border-dotted border-protect">Harmless</LegendItem>
            </>
          ) : (
            <LegendItem swatch="bg-ink/10 border-b-2 border-dashed border-ink">
              Differs between panels
            </LegendItem>
          )}
        </ul>
      </div>
    </div>
  );
}
