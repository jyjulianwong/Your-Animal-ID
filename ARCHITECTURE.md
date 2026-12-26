# Architecture

A map of where the code lives and how data moves through it. All diagrams are
[Mermaid](https://mermaid.js.org/): GitHub renders them inline, and they're plain text you can edit in
place or paste into <https://mermaid.live>.

- [1. Deployables](#1-deployables)
- [2. Data flow](#2-data-flow)
- [3. Infrastructure and storage](#3-infrastructure-and-storage)
- [4. Where to find things](#4-where-to-find-things)
- [5. Decisions](#5-decisions)

---

## 1. Deployables

Two things run. There is **no database**: the server keeps nothing between requests, and the
person's answers and photo live only in the browser page.

```mermaid
flowchart LR
    subgraph browser["Browser (GitHub Pages)<br/>client/"]
        UI["React app<br/>welcome, quiz, selfie, result"]
        CARD["lib/card.ts<br/>draws and downloads the ID"]
    end

    subgraph lambda["Lambda (zip, Python 3.12)"]
        MAIN["server/main.py<br/>Mangum handler"]
        ROUTES["server/routes.py<br/>/v1/questions, /analyze, /portrait"]
        RESTRICT["server/restrictions.py<br/>UK only, bare 403"]
    end

    OR["OpenRouter<br/>language model"]
    GEM["Gemini Interactions API<br/>image model"]

    UI -->|HTTPS| RESTRICT --> ROUTES
    UI --> CARD
    ROUTES -->|scene + animal| OR
    ROUTES -->|selfie + prompt| GEM
```

Import rules: `quiz/`, `animals.py`, `analysis.py`, `portrait.py` know nothing of HTTP; `llm/` holds
the two provider clients behind small protocols (`LanguageModel`, `ImageModel`); `server/` wires
them in as FastAPI dependencies, which is how the tests and `tests/e2e/test_server.py` swap in stand-ins.

## 2. Data flow

```mermaid
sequenceDiagram
    actor P as Person
    participant C as Client
    participant S as Lambda
    participant L as OpenRouter
    participant G as Gemini

    P->>C: nickname
    C->>S: GET /v1/questions (also the access check)
    S-->>C: 16 questions, no scores
    P->>C: 16 answers, then a selfie
    Note over C: selfie shrunk to 1024 px,<br/>re-encoded as JPEG, metadata gone
    C->>S: POST /v1/analyze (nickname, answers)
    S->>S: score answers into a profile
    S->>L: profile + answers + animal roster
    L-->>S: animal, title, description, strengths, quirk, scene
    S-->>C: result (validated, with a fallback if the model failed)
    C->>S: POST /v1/portrait (animal, scene, selfie)
    S->>G: fixed prompt with the scene inside + selfie (store=false)
    G-->>S: picture
    S-->>C: picture
    Note over C: draws the frame, signs the name,<br/>offers the PNG
```

Why two calls: API Gateway cuts a request off at 30 s, and the language model plus the image
model together might not fit. Splitting them also lets the client show the result while the portrait
is painted. The cost is that the client sends the scene back, so the server bounds and cleans it and
wraps it in fixed instructions; it can never replace them.

## 3. Infrastructure and storage

```mermaid
flowchart TB
    GH["GitHub Actions (OIDC)"] -->|terraform apply, update-function-code| AWS
    subgraph AWS["AWS eu-west-2"]
        APIGW["API Gateway HTTP API<br/>throttled; tighter on POST /v1/portrait"]
        FN["Lambda yaid-api (512 MB, 29 s)"]
        SSM[("SSM SecureStrings<br/>two model keys")]
        S3[("S3 artifacts<br/>Lambda zips")]
        SNS["SNS alerts (email)"]
        APIGW --> FN
        FN --> SSM
        FN -. errors .-> SNS
    end
    PAGES["GitHub Pages<br/>your-animal-id.jyjwong.com"] --> APIGW
```

Terraform has a `bootstrap/` stack (state bucket, lock table, GitHub OIDC role; applied once by
`scripts/bootstrap.sh`) and the main stack. The API is an HTTP API rather than a Lambda Function URL
because the AWS Organization's policy denies anonymous Function URL invocation. Nothing is stored:
S3 only holds deployment zips.

## 4. Where to find things

| To change… | Edit |
|---|---|
| The questions | `src/yaid/quiz/questions.py` (the client renders whatever it serves) |
| The animals | `src/yaid/animals.py` |
| What the language model is asked | `SYSTEM` and `build_prompt` in `src/yaid/analysis.py` |
| What the image model is asked | `build_prompt` in `src/yaid/portrait.py` |
| The models | `YAID_LANGUAGE_MODEL`, `YAID_TEXT_TO_IMAGE_MODEL` (`.env`, or repository variables when deployed) |
| Who may use the API | `src/yaid/server/restrictions.py` |
| The look of the ID card | `client/src/lib/card.ts` |
| The look of the app | `client/tailwind.config.js`, `client/src/index.css` |

## 5. Decisions

- **Scores are server-side and hidden.** The client sends option indexes, never scores, so the
  profile cannot be dialled in by editing a request, and the model never does arithmetic.
- **The model picks from a roster, never invents.** Its answer is validated against the 32 animals;
  anything else falls back to the profile's animal. A roster also means every animal has a
  tested, familiar look in the image model.
- **The photo never reaches the language model.** Only the image model sees it, with `store=false`.
- **Bare 403.** A refused request says nothing about why, so there is nothing to probe. GitHub
  Pages cannot refuse a visitor, so the client's first request doubles as the access check.
- **Card drawn in the browser.** One canvas is both the preview and the download, so they cannot differ.
