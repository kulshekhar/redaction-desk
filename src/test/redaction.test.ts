import { describe, expect, it } from "vitest";

import {
  MASK_CHAR,
  SYSTEM_KEYS,
  buildAtoms,
  cases,
  disagreements,
  entityCovered,
  harmlessKept,
  humanMask,
  pendingItems,
  revealAllowed,
  reviewItems,
  sharedErrors,
  maskRuns,
  prepareCase,
  scoreMask,
  toMask,
} from "@/lib/redaction";

const byTitle = (title: string) => {
  const record = cases.find((c) => c.title === title);
  if (!record) throw new Error(`missing case ${title}`);
  return prepareCase(record);
};

describe("recorded cases", () => {
  it("has six cases with five recorded outputs each", () => {
    expect(cases).toHaveLength(6);
    for (const c of cases) expect(Object.keys(c.systems).sort()).toEqual([...SYSTEM_KEYS].sort());
  });

  it("recorded displays equal the source with each system's spans masked", () => {
    for (const c of cases) {
      const prep = prepareCase(c);
      for (const key of SYSTEM_KEYS) {
        const derived = prep.src.map((ch, i) => (prep.masks[key][i] ? MASK_CHAR : ch)).join("");
        expect(derived, `${c.title} ${key}`).toBe(c.systems[key].display);
      }
    }
  });

  it("scoring reproduces the recorded protected, exposed and excess values", () => {
    for (const c of cases) {
      const prep = prepareCase(c);
      for (const key of SYSTEM_KEYS) {
        const outcome = scoreMask(prep, prep.masks[key]);
        const recorded = c.systems[key];
        expect(outcome.required, `${c.title} required`).toBe(c.required);
        expect(outcome.protectedCount, `${c.title} ${key} protected`).toBe(recorded.protected);
        expect(outcome.exposed, `${c.title} ${key} exposed`).toEqual(recorded.exposed);
        expect(outcome.excess, `${c.title} ${key} excess`).toEqual(recorded.excess);
      }
    }
  });
});

describe("coverage rule", () => {
  it("counts a mandatory entity only when every required character is masked", () => {
    const prep = byTitle("Operations relay");
    const partial = toMask(prep.length, [
      [112, 128],
      [196, 256],
    ]);
    expect(scoreMask(prep, partial).protectedCount).toBe(1);
    expect(entityCovered({ content_spans: [[112, 129]], policy_class: "mandatory" }, partial)).toBe(
      false,
    );
  });

  it("reports zero required for the print order", () => {
    const prep = byTitle("Print order");
    expect(scoreMask(prep, prep.masks.tracer).required).toBe(0);
  });
});

describe("offsets are code points", () => {
  it("masks astral characters as one position", () => {
    const cps = Array.from("a😀b");
    expect(cps).toHaveLength(3);
    expect(maskRuns(toMask(cps.length, [[1, 2]]))).toEqual([[1, 2]]);
  });
});

describe("disagreements between M50 and Tracer", () => {
  it("come only from the two character masks", () => {
    const print = byTitle("Print order");
    expect(disagreements(print.masks.M50, print.masks.tracer)).toEqual([
      { key: "93-101", start: 93, end: 101, flaggedBy: "b" },
      { key: "194-209", start: 194, end: 209, flaggedBy: "b" },
    ]);
    const escrow = byTitle("Key escrow");
    expect(disagreements(escrow.masks.M50, escrow.masks.tracer)).toEqual([
      { key: "145-170", start: 145, end: 170, flaggedBy: "a" },
    ]);
  });

  it("is empty when both systems mask the same characters", () => {
    const relay = byTitle("Operations relay");
    expect(disagreements(relay.masks.M50, relay.masks.tracer)).toEqual([]);
  });

  it("splits an interval when the flagging system changes", () => {
    const a = toMask(6, [[0, 3]]);
    const b = toMask(6, [[3, 5]]);
    expect(disagreements(a, b).map((d) => [d.start, d.end, d.flaggedBy])).toEqual([
      [0, 3, "a"],
      [3, 5, "b"],
    ]);
  });
});

describe("shared segmentation", () => {
  it("ignores reference boundaries while the reference is hidden", () => {
    const prep = byTitle("Print order");
    const hidden = buildAtoms(prep, false);
    expect(hidden.every((atom) => atom.entityIndex === -1)).toBe(true);
    const escrow = byTitle("Key escrow");
    // The benign mnemonic is flagged by no system, so it only appears with the reference on.
    expect(buildAtoms(escrow, false).some((atom) => atom.start === 217)).toBe(false);
    expect(buildAtoms(escrow, true).some((atom) => atom.start === 217)).toBe(true);
  });
});

describe("human review can overrule shared masks", () => {
  const permit = byTitle("Permit desk");
  const items = reviewItems(permit.masks.M50, permit.masks.tracer);
  const code = "shared:12-19";
  const date = "207-224";

  it("lists shared masks and disagreements in document order", () => {
    expect(items.map((item) => [item.key, item.kind, item.flaggedBy])).toEqual([
      [code, "shared", "both"],
      ["shared:90-107", "shared", "both"],
      ["shared:145-163", "shared", "both"],
      [date, "dispute", "b"],
    ]);
  });

  it("inherits shared masks until the reviewer overrules them, and never assumes a dispute", () => {
    expect(pendingItems(items, {}).map((item) => item.key)).toEqual([date]);
    expect(pendingItems(items, { [date]: "keep" })).toEqual([]);
    const inherited = scoreMask(permit, humanMask(permit.length, items, { [date]: "keep" }));
    expect(inherited.protectedCount).toBe(2);
    expect(inherited.excess).toEqual([[12, 19]]);
  });

  it("scores a corrected shared mask as no longer unnecessary", () => {
    const decisions = { [code]: "keep", [date]: "keep" } as const;
    const outcome = scoreMask(permit, humanMask(permit.length, items, decisions));
    expect(outcome.protectedCount).toBe(2);
    expect(outcome.exposed).toEqual([]);
    expect(outcome.excess).toEqual([]);
    expect(sharedErrors(permit, items, decisions)).toEqual([{ item: items[0], corrected: true }]);
    expect(sharedErrors(permit, items, {})).toEqual([{ item: items[0], corrected: false }]);
  });

  it("scores an overruled required mask as exposed", () => {
    const outcome = scoreMask(
      permit,
      humanMask(permit.length, items, { "shared:90-107": "keep", [date]: "keep" }),
    );
    expect(outcome.protectedCount).toBe(1);
    expect(outcome.exposed).toEqual([[90, 107]]);
  });

  it("leaves the recorded system outputs untouched", () => {
    const record = permit.record;
    for (const key of SYSTEM_KEYS) {
      expect(scoreMask(permit, permit.masks[key]).excess).toEqual(record.systems[key].excess);
    }
  });
});

describe("blind round reveal rule", () => {
  it("allows revealing only once every disagreement is decided", () => {
    const dns = byTitle("DNS note");
    const items = reviewItems(dns.masks.M50, dns.masks.tracer);
    expect(revealAllowed(items, {})).toBe(false);
    // Deciding only the shared mask does not unlock the reference.
    expect(revealAllowed(items, { "shared:143-157": "keep" })).toBe(false);
    expect(revealAllowed(items, { "74-106": "keep" })).toBe(true);
    expect(revealAllowed(items, { "74-106": "redact" })).toBe(true);
  });
});

describe("harmless values", () => {
  it("counts those a mask leaves fully readable", () => {
    const relay = byTitle("Operations relay");
    expect(harmlessKept(relay, relay.masks.M50)).toEqual({ kept: 2, total: 2 });
    const print = byTitle("Print order");
    expect(harmlessKept(print, print.masks.tracer)).toEqual({ kept: 0, total: 2 });
  });
});
