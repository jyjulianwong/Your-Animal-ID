# Your Animal ID

If you were an animal, which one would you be? Type a nickname, answer 16 quick everyday
questions, add a selfie, and get a realistic portrait of you posing with your spirit animal, as a
downloadable "Animal ID" photo card with your name signed in cursive. It's meant to be funny and cute.

**Alpha:** an early, pre-production build. Expect rough edges.

- How it is built: [ARCHITECTURE.md](ARCHITECTURE.md)
- What changed and when: [CHANGELOG.md](CHANGELOG.md)

```
 browser (GitHub Pages)              AWS (eu-west-2)
┌────────────────────────┐  HTTPS   ┌──────────────────────────────────────┐
│ nickname → 16 questions│─────────▶│ API Gateway (throttled)              │
│ → selfie → result      │          │   └─ Lambda (FastAPI)                │
│ draws + downloads the  │◀─────────│        ├─ OpenRouter  (language)     │
│ Animal ID card (canvas)│          │        └─ Gemini      (image)        │
└────────────────────────┘          └──────────────────────────────────────┘
 everything in memory only           no database, no storage, no content logged
```

## How it works

1. **Questions** (`src/yaid/quiz/questions.py`): everyday moments ("It's Friday evening…"), never a
   direct personality question. Four per axis of a well-made personality test, alternating multiple
   choice and a five-step spectrum.
2. **Profile** (`quiz/scoring.py`): deterministic. The answers become a four-letter profile with
   how strongly each way the person leans. That code is never shown.
3. **Animal** (`analysis.py`): the language model chooses one of 32 roster animals
   (`animals.py`) from the profile and the answers, and writes the result and a portrait scene. If
   it fails, the profile's own animal is used, so the portrait is never held up.
4. **Portrait** (`portrait.py`): the image model gets the shrunken selfie and a fixed prompt with
   the scene inside it. The browser then draws the Animal ID card and offers it for download.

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

No accounts, no database, no analytics. Answers and the photo live in the page's memory and are
forgotten on reload. The selfie is shrunk in the browser (its metadata, such as location, is
dropped) and sent once, through the API, to Google's Gemini with storage turned off. The language
model sees the nickname and the answers, never the photo. Logs hold counts and error kinds only.
