import { createFileRoute, Link } from "@tanstack/react-router";

import { cn } from "@/lib/utils";

export const Route = createFileRoute("/results")({
  head: () => ({
    meta: [
      { title: "Results & method · Redaction Desk" },
      {
        name: "description",
        content:
          "Measured RedactionBench R-Scores for base and Halo-trained Nemotron, the Tracer combination tradeoff, evaluation setup and cost.",
      },
      { property: "og:title", content: "Results & method · Redaction Desk" },
      {
        property: "og:description",
        content:
          "Measured RedactionBench R-Scores for base and Halo-trained Nemotron, the Tracer combination tradeoff, evaluation setup and cost.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Results,
});

const SCORES: { name: string; note: string; score: string; value: number; tone: string }[] = [
  { name: "Base", note: "Original Nemotron", score: "0.24653", value: 0.24653, tone: "bg-ink/45" },
  { name: "M50", note: "Trained Nemotron", score: "0.65093", value: 0.65093, tone: "bg-primary" },
  { name: "PII-Tracer", note: "Specialist", score: "0.59015", value: 0.59015, tone: "bg-ink/45" },
  {
    name: "Base + Tracer",
    note: "Combined",
    score: "0.36835",
    value: 0.36835,
    tone: "bg-ink/45",
  },
  {
    name: "M50 + Tracer",
    note: "Combined",
    score: "0.71322",
    value: 0.71322,
    tone: "bg-primary/60",
  },
];

const TRADEOFF: {
  label: string;
  hint: string;
  m50: string;
  combo: string;
  m50Width: number;
  comboWidth: number;
  better: "m50" | "combo";
  verdict: string;
}[] = [
  {
    label: "Mandatory items fully protected",
    hint: "Higher is safer",
    m50: "79.8%",
    combo: "73.6%",
    m50Width: 79.8,
    comboWidth: 73.6,
    better: "m50",
    verdict: "M50 alone protects more",
  },
  {
    label: "Harmless characters preserved",
    hint: "Higher is more readable",
    m50: "98.427%",
    combo: "99.478%",
    m50Width: 98.427,
    comboWidth: 99.478,
    better: "combo",
    verdict: "Combination preserves more",
  },
  {
    label: "Documents leaking per run",
    hint: "Average of 189 eligible · lower is safer",
    m50: "137.33",
    combo: "141.33",
    m50Width: (137.33 / 189) * 100,
    comboWidth: (141.33 / 189) * 100,
    better: "m50",
    verdict: "M50 alone leaks in fewer",
  },
];

function Fact({ term, children }: { term: string; children: string }) {
  return (
    <div className="border-t border-rule py-2.5">
      <dt className="eyebrow text-muted-foreground">{term}</dt>
      <dd className="mt-1 text-sm text-foreground">{children}</dd>
    </div>
  );
}

function Results() {
  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pt-4 pb-8 lg:px-6">
      <div className="border-b border-rule pb-3">
        <p className="eyebrow text-primary">
          Results &amp; method · Measured, not official ranking
        </p>
        <h1 className="mt-1 text-lg font-semibold tracking-tight text-balance sm:text-xl">
          Halo post-training lifted standalone Nemotron from 0.24653 to 0.65093 mean R-Score
        </h1>
      </div>

      <div className="mt-5 grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section aria-labelledby="lead-heading">
          <h2 id="lead-heading" className="eyebrow text-muted-foreground">
            Standalone model · mean RedactionBench R-Score
          </h2>
          <p className="mt-3 flex flex-wrap items-baseline gap-x-3 text-3xl font-semibold tracking-tight">
            <span className="text-muted-foreground">0.24653</span>
            <span aria-hidden="true" className="text-xl text-muted-foreground">
              →
            </span>
            <span className="sr-only">to</span>
            <span className="text-primary">0.65093</span>
          </p>
          <ul className="mt-4 grid grid-cols-3 border-y border-rule text-sm">
            <li className="py-2.5 pr-3">
              <span className="block font-semibold">+0.40440</span>
              <span className="text-xs text-muted-foreground">absolute gain</span>
            </li>
            <li className="border-l border-rule px-3 py-2.5">
              <span className="block font-semibold">~164%</span>
              <span className="text-xs text-muted-foreground">relative gain</span>
            </li>
            <li className="border-l border-rule py-2.5 pl-3">
              <span className="block font-semibold">11 of 11</span>
              <span className="text-xs text-muted-foreground">categories improved</span>
            </li>
          </ul>
          <p className="mt-4 max-w-prose text-sm text-muted-foreground">
            Base is the original NVIDIA Nemotron; M50 is the same model after Halo post-training.
            Scores are means over 200 documents and three seeds.
          </p>
        </section>

        <section aria-labelledby="scores-heading">
          <h2 id="scores-heading" className="eyebrow text-muted-foreground">
            Measured R-Scores · all five systems
          </h2>
          <ul className="mt-3 grid gap-2">
            {SCORES.map((row) => (
              <li
                key={row.name}
                className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_4rem] items-center gap-x-3 text-sm sm:grid-cols-[9.5rem_minmax(0,1fr)_4rem]"
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{row.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{row.note}</span>
                </span>
                <span aria-hidden="true" className="h-4 rounded-[2px] bg-secondary">
                  <span
                    className={cn("block h-full rounded-[2px]", row.tone)}
                    style={{ width: `${row.value * 100}%` }}
                  />
                </span>
                <span className="text-right font-medium">{row.score}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 max-w-prose text-xs text-muted-foreground">
            Bars run from 0 to 1. A combined system masks only the characters flagged by both of its
            parts. These are this project’s own measurements, not an official ranking.
          </p>
        </section>
      </div>

      <section aria-labelledby="tradeoff-heading" className="mt-8 border-t border-rule pt-5">
        <div className="grid gap-x-10 gap-y-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div>
            <h2 id="tradeoff-heading" className="text-base font-semibold">
              The tradeoff: a higher score that leaks more
            </h2>
            <p className="mt-2 max-w-prose text-sm text-foreground">
              M50 + Tracer has the higher R-Score (0.71322 vs 0.65093) because masking only where
              both agree leaves more harmless text readable. The price is safety: whenever either
              system misses a secret, the combination exposes it. Fewer mandatory items end up fully
              protected and more documents leak.
            </p>
            <p className="mt-2 max-w-prose text-sm text-muted-foreground">
              Which is preferable depends on what a miss costs you. The Key escrow case shows this
              failure on a single document.
            </p>
            <Link
              to="/"
              search={{ case: "fresh-02-key-escrow", a: "M50", b: "M50_T" }}
              className="mt-3 inline-block text-sm font-medium text-primary underline underline-offset-4"
            >
              See it in Key escrow
            </Link>
          </div>
          <div className="overflow-hidden rounded-md border border-rule bg-paper">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-b border-rule px-4 py-2 text-xs text-muted-foreground">
              <span>Measure</span>
              <span className="flex gap-4">
                <span className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="inline-block size-2.5 rounded-[2px] bg-primary"
                  />
                  M50
                </span>
                <span className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="inline-block size-2.5 rounded-[2px] bg-ink/45"
                  />
                  M50 + Tracer
                </span>
              </span>
            </div>
            <ul>
              {TRADEOFF.map((row) => (
                <li
                  key={row.label}
                  className="grid gap-x-6 gap-y-1.5 border-b border-rule px-4 py-3 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]"
                >
                  <div>
                    <p className="text-sm font-semibold">{row.label}</p>
                    <p className="text-xs text-muted-foreground">{row.hint}</p>
                    <p className="mt-1 text-xs font-medium text-accent-foreground">{row.verdict}</p>
                  </div>
                  <dl className="grid gap-1.5 self-center text-sm">
                    {(
                      [
                        ["M50", row.m50, row.m50Width, "bg-primary", row.better === "m50"],
                        [
                          "M50 + Tracer",
                          row.combo,
                          row.comboWidth,
                          "bg-ink/45",
                          row.better === "combo",
                        ],
                      ] as const
                    ).map(([name, value, width, tone, best]) => (
                      <div
                        key={name}
                        className="grid grid-cols-[minmax(0,1fr)_4.5rem] items-center gap-x-3"
                      >
                        <dt className="sr-only">{name}</dt>
                        <span aria-hidden="true" className="h-3 rounded-[2px] bg-secondary">
                          <span
                            className={cn("block h-full rounded-[2px]", tone)}
                            style={{ width: `${width}%` }}
                          />
                        </span>
                        <dd
                          className={cn(
                            "text-right",
                            best ? "font-semibold" : "text-muted-foreground",
                          )}
                        >
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section aria-labelledby="method-heading" className="mt-8">
        <h2 id="method-heading" className="text-base font-semibold">
          Method and limits
        </h2>
        <dl className="mt-3 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-4">
          <Fact term="Evaluation set">200 documents, scored with 3 seeds: 17, 31 and 73.</Fact>
          <Fact term="Not a clean holdout">
            57 documents informed development. The remaining 143 had previously been scored for an
            older system.
          </Fact>
          <Fact term="Demo cases">
            The six selected fictional demos are independent illustrations. They are not benchmark
            samples and not proof of safety.
          </Fact>
          <Fact term="Cost">
            The two final Halo LoRA runs cost $11.30 of $139.33 overall Nemotron Modal app usage.
            Nebius synthesis and OpenRouter screening are separate.
          </Fact>
        </dl>
      </section>

      <footer className="mt-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-rule pt-3 text-xs text-muted-foreground">
        <p>
          <span className="font-semibold text-foreground">
            White Circle Halo Competition · @kulshekhar
          </span>
        </p>
        <p>Interactive showcase built with Lovable.</p>
      </footer>
    </main>
  );
}
