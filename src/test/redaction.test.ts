import { describe, expect, it } from "vitest";

import {
  MASK_CHAR,
  SYSTEM_KEYS,
  buildAtoms,
  cases,
  disagreements,
  entityCovered,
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
