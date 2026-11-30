<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Ambassador student questions use isolated tables and route-derived conversation IDs; the existing Concierge stays unchanged to preserve its tools and team workflows.
- Model calls use server-side AI Gateway streaming adapted to AI SDK UIMessage parts, with completed replies persisted once and caller ownership checked before generation.
- New ambassador question access is verified through the caller's advisor-to-university assignment under RLS, never through editable profile metadata.
- Prefix public media literals with the resolved Vite base using scripts/public-media.ts during app compilation; this supports subfolder hosting without changing shared edge-function source or root-hosted previews.
