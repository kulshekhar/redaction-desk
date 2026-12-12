<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- `src/data/cases.json` is the recorded dataset, imported byte-for-byte and listed in `.prettierignore`; never edit or reformat it. Why: results must stay the recorded ones.
- All redaction logic lives in `src/lib/redaction.ts` (code point offsets via `Array.from`, masks, scoring, disagreements) and is covered by `src/test/redaction.test.ts`; components only render. Why: one tested source of truth.
- Prediction masks are built only from `systems[key].spans`; reference annotations (`entities`) are read only by scoring/annotation code and only rendered when the reference is revealed. Why: no leakage of ground truth.
- Document text renders as plain text nodes; status cues come from `data-*` attributes and CSS `::after` in `src/styles.css`, so pane text equals the recorded display exactly. Why: verifiable output and safe rendering.
- Review selection (case, panes, view) lives in the `/` URL search; reveal, walkthrough and per-case human decisions live in `ReviewStateProvider` in the root layout. Why: shareable state, decisions survive navigation.
- No network at runtime: fonts are self-hosted via `@fontsource-variable/*`; no backend, server functions or external links. Why: owner requirement.
- A mask is drawn by CSS over the source text (`data-src` on `.seg-text`, recorded mask characters kept as the zero-size text node), and span labels are absolutely positioned above the line. Why: every pane wraps identically, so passages stay aligned, and pane text still equals the recorded display.
- Human review is built from `reviewItems` (disagreements plus shared masks) and `humanMask` in `src/lib/redaction.ts`; shared masks are inherited unless a decision says `keep`, undecided disagreements are never scored, and system masks are never mutated. Why: reviewers can overrule both models without touching recorded outputs.
- The reference toggle is per view (`revealCompare` starts on, `revealReview` starts off) in `ReviewStateProvider`, which also holds the blind-challenge step. Why: the opening example shows its outcome while review stays blind.
- While a blind round is active, every reveal control (header switch, challenge button, Compare to reference) goes through `revealLocked`/`changeReveal` in `ReviewWorkspace`, which use `revealAllowed` from `src/lib/redaction.ts`; outcome labels of unplayed challenge cases are hidden during the walkthrough and rounds. Why: no way to see answers before deciding.
