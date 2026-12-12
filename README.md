# Redaction Desk

Create Redaction Desk, an interactive privacy review workspace demonstrating the real effect of Halo post-training on NVIDIA Nemotron. Build the finished experience now in this project. Keep the project unpublished. No deploy, API, backend, database, user uploads, external calls or paid connectors. Everything runs locally in the browser from the attached cases.json, which contains six curated fictional cases with recorded predictions. Import it into the app unchanged. Do not simulate live AI, change any data or invent results. If you cannot access the file tell me before substituting anything.

Make the design feel like beautifully typeset working software for a privacy professional. A restrained warm ivory canvas, ink text, deep emerald accents and rules, an original small redaction-bars logo, subtle paper-white document pages. Strong clear sans-serif UI, natural readable document type, tabular numbers. Precise spacing, no gradients or marketing hero. Build an exceptional, uncluttered first viewport at 1440x900 and 1280x800, no oversized metrics. Header “Redaction Desk” and functional Review / Results & method navigation. Clearly label "Recorded outputs · Synthetic cases". Short guiding line “What would you redact before sharing this document?” On desktop a slim selectable case list at left with 6 descriptive names, center a prominent before/after document comparison. Show Operations relay first with Base and trained M50 side by side and a clear training difference visible immediately. Mark the changed spans so the viewer sees which secrets the base left exposed and the trained model masks. Preserve whitespace, let long strings wrap. Show a concise case note and counts for items fully protected / required after reference reveal. Use ink masks, emerald for correct protection, red for exposed secrets, amber for unnecessary masking, all with accessible text cues. Small screens use a case picker and easy panel switch, no horizontal overflow. Accessible controls, visible focus, reduced motion and solid contrast. Always include “Human review required. Models can miss secrets.”

Make it interactive, not a landing page:
- Allow comparing source, Original Nemotron (base), Trained Nemotron M50 (M50), PII-Tracer (tracer), M50 + Tracer (M50_T), and Base + Tracer (base_T) using useful controls. Hover, focus or tap a span to compare flags. Sync highlights across panes. Show the original source on demand.
- Guided 3-case walkthrough with start/next/back/exit. Operations relay shows training recovered two secrets. Key escrow compares M50 vs M50_T, where Tracer's miss exposes the passphrase. Print order compares Tracer vs M50, where Tracer masks two harmless values. Include a clear route to review disagreements.
- “Review disagreements” compares trained M50 and Tracer. Derive contiguous intervals of disagreement only from the two systems' character masks. Keep common redactions, show exact disputed text and who flags it; let users choose Redact or Keep for each, see their own preview, reset, and compare their result to references. Do not silently auto-decide unresolved spans. Show a helpful zero-disagreement state linking to Key escrow. Keep human decisions separate by case. Provide “Reveal reference” toggle showing reference-only annotations and outcomes, without modifying predictions. Hide spoilers such as case notes and ground-truth stats with reference off.
- Data keys: cases[].source, entities[].content_spans, policy_class mandatory/benign, required, systems[key].{spans,display,protected,exposed,excess}. All offsets are half-open Unicode code points, use Array.from and render text nodes safely. Only count a mandatory entity covered if every required character is masked. Show “No secrets required” when required=0. Never feed reference annotations into model predictions.

Results & method: clear compact visual comparison, not a wall of text. Lead with standalone 0.24653 → 0.65093 mean RedactionBench R-Score (+0.40440, ~164% relative, improved all 11 categories). 200 docs, 3 seeds 17/31/73, 57 informed development, remaining 143 previously scored for older system. Measured R-Scores: Base 0.24653, M50 0.65093, PII-Tracer 0.59015, Base + Tracer 0.36835, M50 + Tracer 0.71322. Combined masks only characters flagged by both. Compare M50 vs M50 + Tracer: 79.8% vs 73.6% mandatory items fully protected, 98.427% vs 99.478% harmless characters preserved, 137.33 vs 141.33 / 189 eligible documents leaking per run on average. Explicitly explain this tradeoff. Six selected fictional demos are independent illustrations, not benchmark samples or safety proof. Two final Halo LoRA runs cost $11.30 of $139.33 overall Nemotron Modal app usage. Nebius synthesis and OpenRouter screening separate. Credit “White Circle Halo Competition · @kulshekhar” and Lovable for the interactive showcase. Do not imply official ranking. No external links to unpublished materials.

Before finishing verify build and browser interactions on desktop and mobile, compare recorded displays on all 6 cases x 5 outputs, test reveal, reset, disagreement editing and navigation. Report what you actually checked. No publishing.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/4c7fd98c-d0e1-47e7-9262-a629de468c09).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
