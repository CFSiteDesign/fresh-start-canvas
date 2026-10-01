# UNI Advisors

Outreach desk for the Mad Monkey **Uni Advisors programme**: students who rep Mad Monkey at their university, get free stays and perks, and keep the commission.

The desk (`src/`, Lovable TanStack Start + Supabase) is the whole thing. Nothing logs into Instagram or TikTok:

| Step | Where | What happens |
| --- | --- | --- |
| **Find students** | Universities, `supabase/functions/source-students` | Web search plus the campus Instagram location tag find student accounts on TikTok and Instagram; Apify reads their real follower counts. Keeps 5,000+ followers, about 75% TikTok (both in Settings). |
| **Review** | Prospects | A person qualifies the good ones, or adds a student by hand. Only students in this list get messages. |
| **Write openers** | Prospects, `supabase/functions/draft-openers` | Claude writes a first message for each qualified student, for the platform they're on. |
| **Send** | Queue | A person copies each message, sends it from the TikTok or Instagram app, and marks it sent. Replies carry on in the app. |

The Python engine that ran the Instagram account was retired on 1 Oct 2026 (Instagram's new-device approval blocks automated logins). Read [PLAN.md](PLAN.md) for the history.

## Development

```sh
npm i
npm run dev
```

Edge functions are deployed through the Lovable agent, not from here. They need `ANTHROPIC_API_KEY` and, for Find students, `APIFY_TOKEN` in the project's secrets.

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
