import raw from "@/data/cases.json";

/**
 * Redaction logic for the recorded cases.
 * All offsets are half-open Unicode code point offsets (Array.from), never UTF-16 indices.
 * Reference annotations (entities) are only read by scoring/annotation helpers and never
 * by anything that builds a system's mask.
 */

export type Span = readonly [number, number];
export type SystemKey = "base" | "M50" | "tracer" | "M50_T" | "base_T";
export type PaneKey = "source" | SystemKey;

export interface Entity {
  content_spans: Span[];
  policy_class: "mandatory" | "benign";
}

export interface SystemOutput {
  spans: Span[];
  display: string;
  protected: number;
  exposed: Span[];
  excess: Span[];
}

export interface CaseRecord {
  id: string;
  title: string;
  label: string;
  note: string;
  source: string;
  entities: Entity[];
  required: number;
  systems: Record<SystemKey, SystemOutput>;
}

export interface CaseFile {
  schema: number;
  synthetic: boolean;
  seeds: number[];
  panel_sha256: string;
  offsets: string;
  cases: CaseRecord[];
}

export const caseFile = raw as unknown as CaseFile;
export const cases: CaseRecord[] = caseFile.cases;

export const SYSTEM_KEYS: SystemKey[] = ["base", "M50", "tracer", "M50_T", "base_T"];
export const PANE_KEYS: PaneKey[] = ["source", ...SYSTEM_KEYS];

export const PANE_META: Record<PaneKey, { name: string; short: string }> = {
  source: { name: "Source document", short: "Source" },
  base: { name: "Original Nemotron · Base", short: "Base" },
  M50: { name: "Trained Nemotron · M50", short: "M50" },
  tracer: { name: "PII-Tracer", short: "Tracer" },
  M50_T: { name: "M50 + Tracer", short: "M50 + Tracer" },
  base_T: { name: "Base + Tracer", short: "Base + Tracer" },
};

export const MASK_CHAR = "█";

export function isPaneKey(value: unknown): value is PaneKey {
  return typeof value === "string" && (PANE_KEYS as string[]).includes(value);
}

/** Character mask from half-open code point spans. */
export function toMask(length: number, spans: readonly Span[]): boolean[] {
  const mask = new Array<boolean>(length).fill(false);
  for (const [start, end] of spans) {
    for (let i = Math.max(0, start); i < Math.min(length, end); i++) mask[i] = true;
  }
  return mask;
}

/** Maximal runs of true as half-open spans. */
export function maskRuns(mask: readonly boolean[]): Span[] {
  const out: Span[] = [];
  let start = -1;
  for (let i = 0; i <= mask.length; i++) {
    const on = i < mask.length && mask[i] === true;
    if (on && start < 0) start = i;
    if (!on && start >= 0) {
      out.push([start, i]);
      start = -1;
    }
  }
  return out;
}

/** Split [0, length) at every boundary of the given span groups. */
export function splitAt(length: number, groups: readonly (readonly Span[])[]): Span[] {
  const cuts = new Set<number>([0, length]);
  for (const group of groups) {
    for (const [start, end] of group) {
      if (start > 0 && start < length) cuts.add(start);
      if (end > 0 && end < length) cuts.add(end);
    }
  }
  const sorted = [...cuts].sort((x, y) => x - y);
  const out: Span[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const start = sorted[i];
    const end = sorted[i + 1];
    if (start !== undefined && end !== undefined && end > start) out.push([start, end]);
  }
  return out;
}

/** A mandatory entity is covered only if every one of its characters is masked. */
export function entityCovered(entity: Entity, mask: readonly boolean[]): boolean {
  let chars = 0;
  for (const [start, end] of entity.content_spans) {
    for (let i = start; i < end; i++) {
      chars++;
      if (mask[i] !== true) return false;
    }
  }
  return chars > 0;
}

export interface Prepared {
  record: CaseRecord;
  /** Source as code points. */
  src: string[];
  length: number;
  /** Prediction masks, built from systems[key].spans only. */
  masks: Record<SystemKey, boolean[]>;
  /** Recorded display strings as code points. */
  display: Record<SystemKey, string[]>;
  /** Reference: characters of mandatory entities. */
  mandatory: boolean[];
  /** Reference: entity index per character, -1 when none. */
  entityAt: number[];
}

const preparedCache = new Map<string, Prepared>();

export function prepareCase(record: CaseRecord): Prepared {
  const cached = preparedCache.get(record.id);
  if (cached) return cached;
  const src = Array.from(record.source);
  const length = src.length;
  const masks = {} as Record<SystemKey, boolean[]>;
  const display = {} as Record<SystemKey, string[]>;
  for (const key of SYSTEM_KEYS) {
    masks[key] = toMask(length, record.systems[key].spans);
    display[key] = Array.from(record.systems[key].display);
  }
  const mandatory = new Array<boolean>(length).fill(false);
  const entityAt = new Array<number>(length).fill(-1);
  record.entities.forEach((entity, index) => {
    for (const [start, end] of entity.content_spans) {
      for (let i = Math.max(0, start); i < Math.min(length, end); i++) {
        entityAt[i] = index;
        if (entity.policy_class === "mandatory") mandatory[i] = true;
      }
    }
  });
  const prepared: Prepared = { record, src, length, masks, display, mandatory, entityAt };
  preparedCache.set(record.id, prepared);
  return prepared;
}

export interface Outcome {
  required: number;
  protectedCount: number;
  /** Required characters left visible. */
  exposed: Span[];
  /** Masked characters that are not required. */
  excess: Span[];
  maskedSpans: number;
  maskedChars: number;
}

/** Score any mask (a system's or a human's) against the reference. */
export function scoreMask(prep: Prepared, mask: readonly boolean[]): Outcome {
  let required = 0;
  let protectedCount = 0;
  for (const entity of prep.record.entities) {
    if (entity.policy_class !== "mandatory") continue;
    required++;
    if (entityCovered(entity, mask)) protectedCount++;
  }
  const exposed = maskRuns(prep.mandatory.map((need, i) => need && mask[i] !== true));
  const excess = maskRuns(mask.map((on, i) => on && prep.mandatory[i] !== true));
  const runs = maskRuns(mask);
  return {
    required,
    protectedCount,
    exposed,
    excess,
    maskedSpans: runs.length,
    maskedChars: runs.reduce((sum, [start, end]) => sum + (end - start), 0),
  };
}

export interface Dispute {
  key: string;
  start: number;
  end: number;
  /** Which of the two systems masks this interval. */
  flaggedBy: "a" | "b";
}

/**
 * Contiguous intervals where two character masks differ. Derived from the masks alone;
 * an interval ends where the masks agree again or where the flagging system changes.
 */
export function disagreements(a: readonly boolean[], b: readonly boolean[]): Dispute[] {
  const out: Dispute[] = [];
  const length = Math.max(a.length, b.length);
  let start = -1;
  let who: "a" | "b" | null = null;
  for (let i = 0; i <= length; i++) {
    const inA = i < length && a[i] === true;
    const inB = i < length && b[i] === true;
    const now: "a" | "b" | null = inA === inB ? null : inA ? "a" : "b";
    if (now !== who) {
      if (who !== null) out.push({ key: `${start}-${i}`, start, end: i, flaggedBy: who });
      start = i;
      who = now;
    }
  }
  return out;
}

export interface Atom {
  start: number;
  end: number;
  flags: Record<SystemKey, boolean>;
  anyFlag: boolean;
  /** Reference entity index, -1 unless reference annotations were requested. */
  entityIndex: number;
}

/**
 * Shared segmentation of a case so every pane highlights the same intervals.
 * Entity boundaries are only used when includeReference is true, so nothing about the
 * reference leaks into the layout while it is hidden.
 */
export function buildAtoms(prep: Prepared, includeReference: boolean): Atom[] {
  const groups: Span[][] = SYSTEM_KEYS.map((key) => prep.record.systems[key].spans);
  if (includeReference)
    for (const entity of prep.record.entities) groups.push(entity.content_spans);
  const atoms: Atom[] = [];
  for (const [start, end] of splitAt(prep.length, groups)) {
    const flags = {} as Record<SystemKey, boolean>;
    let anyFlag = false;
    for (const key of SYSTEM_KEYS) {
      const on = prep.masks[key][start] === true;
      flags[key] = on;
      if (on) anyFlag = true;
    }
    const entityIndex = includeReference ? (prep.entityAt[start] ?? -1) : -1;
    const last = atoms[atoms.length - 1];
    if (last && !last.anyFlag && last.entityIndex < 0 && !anyFlag && entityIndex < 0) {
      last.end = end;
    } else {
      atoms.push({ start, end, flags, anyFlag, entityIndex });
    }
  }
  return atoms;
}

export function sliceText(cps: readonly string[], start: number, end: number): string {
  return cps.slice(start, end).join("");
}

/* ---------- Human review of M50 vs Tracer ---------- */

export type Decision = "redact" | "keep";

export interface ReviewItem {
  key: string;
  start: number;
  end: number;
  /** "dispute": exactly one system masks it. "shared": both systems mask it. */
  kind: "dispute" | "shared";
  flaggedBy: "a" | "b" | "both";
}

/**
 * Everything a reviewer can decide, in document order: intervals where the two masks differ
 * and intervals both mask. Derived from the two character masks alone.
 */
export function reviewItems(a: readonly boolean[], b: readonly boolean[]): ReviewItem[] {
  const shared = maskRuns(a.map((on, i) => on && b[i] === true)).map(
    ([start, end]): ReviewItem => ({
      key: `shared:${start}-${end}`,
      start,
      end,
      kind: "shared",
      flaggedBy: "both",
    }),
  );
  const disputes = disagreements(a, b).map((d): ReviewItem => ({ ...d, kind: "dispute" }));
  return [...shared, ...disputes].sort((x, y) => x.start - y.start);
}

/** Disputed intervals the reviewer has not decided. They are never assumed either way. */
export function pendingItems(
  items: readonly ReviewItem[],
  decisions: Readonly<Record<string, Decision>>,
): ReviewItem[] {
  return items.filter((item) => item.kind === "dispute" && decisions[item.key] === undefined);
}

/**
 * During a blind round the reference may be revealed only once every disagreement is decided.
 * Every reveal control uses this one rule.
 */
export function revealAllowed(
  items: readonly ReviewItem[],
  decisions: Readonly<Record<string, Decision>>,
): boolean {
  return pendingItems(items, decisions).length === 0;
}

/** Whether an interval is masked in the reviewer's document. Shared masks are inherited unless overruled. */
export function itemMasked(item: ReviewItem, decision: Decision | undefined): boolean {
  return item.kind === "shared" ? decision !== "keep" : decision === "redact";
}

/** The reviewer's own mask. Recorded system masks are never modified. */
export function humanMask(
  length: number,
  items: readonly ReviewItem[],
  decisions: Readonly<Record<string, Decision>>,
): boolean[] {
  const mask = new Array<boolean>(length).fill(false);
  for (const item of items) {
    if (!itemMasked(item, decisions[item.key])) continue;
    for (let i = Math.max(0, item.start); i < Math.min(length, item.end); i++) mask[i] = true;
  }
  return mask;
}

/** Reference: what an interval contains. */
export function referenceKind(
  prep: Prepared,
  start: number,
  end: number,
): "required" | "harmless" | "none" {
  let harmless = false;
  for (let i = start; i < end; i++) {
    if (prep.mandatory[i] === true) return "required";
    if ((prep.entityAt[i] ?? -1) >= 0) harmless = true;
  }
  return harmless ? "harmless" : "none";
}

export interface SharedError {
  item: ReviewItem;
  /** True when the reviewer chose Keep and so undid the mistake. */
  corrected: boolean;
}

/** Reference: shared masks that cover no required character, i.e. both systems were wrong. */
export function sharedErrors(
  prep: Prepared,
  items: readonly ReviewItem[],
  decisions: Readonly<Record<string, Decision>>,
): SharedError[] {
  return items
    .filter(
      (item) => item.kind === "shared" && referenceKind(prep, item.start, item.end) !== "required",
    )
    .map((item) => ({ item, corrected: decisions[item.key] === "keep" }));
}

/** Reference: harmless values a mask leaves completely readable. */
export function harmlessKept(
  prep: Prepared,
  mask: readonly boolean[],
): { kept: number; total: number } {
  let kept = 0;
  let total = 0;
  for (const entity of prep.record.entities) {
    if (entity.policy_class !== "benign") continue;
    total++;
    if (entity.content_spans.every(([start, end]) => !mask.slice(start, end).includes(true)))
      kept++;
  }
  return { kept, total };
}
