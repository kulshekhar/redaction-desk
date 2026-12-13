# Redaction Desk

Compare recorded redactions, then make your own calls before revealing the reference. We built this review workspace in Lovable for the White Circle Halo Competition, ft-nemotron.

[Open the live demo](https://halo-redaction-review-room.lovable.app/) · [Technical writeup](https://huggingface.co/spaces/kulshekhar/halo-m50) · [Halo submission](https://github.com/kulshekhar/halo/tree/cx/ft-nemotron-m50) · [Reproduction guide](https://github.com/kulshekhar/halo/blob/cx/ft-nemotron-m50/competition/m50-release/REPRODUCE.md)

## Try it

Start with **Operations relay** to compare untrained Nemotron with M50. In **Key escrow**, inspect the passcode that the intersection with PII-Tracer leaves visible. Use **Try it yourself** to choose which details to protect. A shared mask can also be wrong.

The demo reads [six synthetic cases](src/data/cases.json) and recorded predictions. It runs without an API key, GPU or model download. The display includes the original source under the visual masks. Never use a screenshot, page source or copied text as a secure redacted document.

## Run locally

Use Bun 1.3.5 and Node.js 24.15.0, the versions used for verification. Run from the repository root.

```sh
bun install --frozen-lockfile --ignore-scripts
bun run test
bun run dev
```

Open the local URL printed by Vite. Stop the development server with Ctrl+C. To check the production build, run

```sh
bun run build
```

Vite and TanStack Start produce a Nitro build in `.output/`. Use the development server for local exploration. The template's preview script expects a different server output path and fails on this revision.

## Evidence and limitations

[Redaction logic](src/lib/redaction.ts) uses half-open Unicode code-point offsets. Predictions come from the saved systems. Reference labels support comparison, and human decisions stay separate. These six examples illustrate outcomes and do not estimate benchmark quality or reviewer time savings.

On 200 RedactionBench documents averaged over seeds 17, 31 and 73, standalone Nemotron went from 0.24653 to 0.65093 mean R-Score. Requiring M50 and PII-Tracer to agree on every masked character raised the score to 0.71322 while leaving more sensitive documents exposed. The writeup covers the 57 development documents, matched controls, limitations and costs. The two final Halo fits used $11.30 gross Modal compute. The three Lovable builds used 29.5 Lovable credits.

## License and attribution

Copyright 2026 kulshekhar. The team's original application code, documentation and contributions to the synthetic examples are licensed under [Apache 2.0](LICENSE). Existing frameworks, fonts, icons, UI components and other third-party material retain their original terms. See [third-party notices](THIRD_PARTY_NOTICES.txt). Model weights and the full benchmark are distributed separately under their own terms.
