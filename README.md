# Your Animal ID

If you were an animal, which one would you be? Type a nickname, answer 16 quick everyday
questions, add a selfie, and get three results: your spirit animal, your dog breed and your cat
breed. Each comes with a realistic portrait of you posing with it, as a downloadable photo card
with your name signed in cursive. It's meant to be funny and cute.

**Alpha:** an early, pre-production build. Expect rough edges.

- How it is built: [ARCHITECTURE.md](ARCHITECTURE.md)
- What changed and when: [CHANGELOG.md](CHANGELOG.md)

```
 browser (GitHub Pages)              AWS (eu-west-2)
┌────────────────────────┐  HTTPS   ┌──────────────────────────────────────┐
│ nickname → 16 questions│─────────▶│ API Gateway (throttled)              │
│ → selfie → 3 results   │          │   └─ Lambda (FastAPI)                │
│ draws + downloads the  │◀─────────│        ├─ OpenRouter  (language)     │
│ Animal ID card (canvas)│          │        └─ Gemini      (image)        │
└────────────────────────┘          └──────────────────────────────────────┘
 answers kept on this device only    no database, no storage, no content logged
```

## How it works

1. **Questions** (`src/yaid/quiz/questions.py`): everyday moments ("It's Friday evening…"), never a
   direct personality question. Four per axis of a well-made personality test, alternating multiple
   choice and a five-step spectrum.
2. **Profile** (`quiz/scoring.py`): deterministic. The answers become a four-letter profile with
   how strongly each way the person leans. That code is never shown.
3. **Three matches** (`analysis.py`): in one call the language model chooses an animal, a dog
   breed and a cat breed, each from a 32-entry roster (`animals.py`, `dogs.py`, `cats.py`), from
   the profile, the answers and the selfie, and writes each result and portrait scene. Each pick is checked on
   its own; one that is invalid falls back to the profile's own entry, so the portraits are never
   held up.
4. **Portraits** (`portrait.py`): for each match the image model gets the shrunken selfie and a
   fixed prompt with the scene inside it (three separate calls, in parallel, each retryable). The
   browser then draws an ID card for each (Animal ID, Dog ID, Cat ID) and offers it for download.
   Three portraits cost three image generations per visit.
5. **Remembering** (`client/src/lib/saved.ts`): once all 16 questions are answered, the nickname and
   answers are kept in the browser's own storage. On a return visit the welcome screen offers
   "Use my previous answers" or "Start a fresh quiz", and "Forget my saved answers".

## Restrictions

The API is limited to UK IP addresses. Anyone else gets a bare `403 Forbidden` and no reason; the
client shows only "403 Forbidden". All of it is in
[src/yaid/server/restrictions.py](src/yaid/server/restrictions.py). Loopback and private addresses are let
through for local development. GitHub Pages cannot refuse a visitor, so a visitor outside the UK
can still load the page's files, but the app cannot run: its first request is refused.

## Develop

```bash
uv sync --all-extras                                   # always pass --all-extras to uv run too
cp .env.example .env                                   # add YAID_OPENROUTER_API_KEY and YAID_GEMINI_API_KEY
uv run --all-extras uvicorn yaid.server.app:app --reload   # API on :8000
cd client && npm ci && npm run dev                     # client on :5173, proxies the API
```

No keys? Run the whole app against stand-in models (a rule-based "language model" and a
generated gradient instead of a portrait):

```bash
uv run --all-extras python -m tests.e2e.test_server         # API on :8000
cd client && npm run dev
```

The browser tests (`npm run test:integration`) start their own stand-in API on :8001 and client on :5174, so
they never touch a dev server that holds your real keys.

Models are set as `<provider>/<model id>`: `YAID_LANGUAGE_MODEL=openrouter/...` and
`YAID_TEXT_TO_IMAGE_MODEL=gemini/...`. See [.env.example](.env.example).

```bash
pre-commit install
uv run --all-extras pytest                              # backend
cd client && npm test && npm run test:integration                    # unit and browser tests
```

## Deploy

Done once: `scripts/bootstrap.sh` (state, lock table, GitHub OIDC role, repository secrets
including both model keys), then the repository variables `AWS_DEPLOY_ENABLED`, `API_BASE_URL` and
`PAGES_DEPLOY_ENABLED`.

- **Infrastructure and Lambda:** every push to `main` touching `terraform/`, `scripts/`, `src/`,
  `pyproject.toml` or `uv.lock` runs `deploy-terraform.yml`: Terraform apply, package, smoke test,
  Lambda update, health check.
- **Client:** every push touching `client/` runs `deploy-client.yml` (GitHub Pages).
- **Custom domain:** `your-animal-id.jyjwong.com`. DNS is managed in Infrastructure-GitHub; the
  domain itself is set in the repository's Pages settings (a GitHub Actions Pages deploy ignores
  the `CNAME` file).

## Privacy

No accounts, no database, no analytics. The photo and the results live in the page's memory and are
forgotten on reload. The one thing kept is the nickname and the quiz answers, in this browser's
`localStorage` only (never sent anywhere to be stored), so a returning visitor can reuse them; they
can be forgotten from the welcome screen, and clearing site data removes them. The selfie is shrunk in the browser (its metadata, such as location, is
dropped) and sent through the API to Google's Gemini, once for each of the three portraits, with storage turned off. The language
model sees the nickname, the answers and the same shrunken photo, to let the person's look nudge the match. Logs hold counts and error kinds only.
