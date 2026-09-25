# UNI Advisors

Outreach desk for the Mad Monkey **Uni Advisors programme**: students who rep Mad Monkey at their university, get free stays and perks, and keep the commission.

Two parts live in this repo:

| Part | Where | What it does |
| --- | --- | --- |
| **Desk** (this app) | `src/` | The CRM the team uses: prospects, send queue, inbox, universities, settings. Lovable TanStack Start + Supabase. |
| **Engine** | `engine/` | Python worker that runs the Instagram account: sources students, sends approved DMs at human pace, syncs the inbox, drafts replies with Claude. |

Read [PLAN.md](PLAN.md) first. The engine has its own [README](engine/README.md).

## Development

```sh
npm i
npm run dev
```

Engine:

```sh
cd engine
.venv/bin/python login.py    # once per machine, saves the Instagram session
.venv/bin/python run.py      # the worker
```

<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev/projects/44b3c2e6-aa7d-4bf8-88be-1e929bcb9319). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
