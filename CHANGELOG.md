# Changelog

Dated entries, newest first. No release versioning.

## 2026-12-27 (app icons)

- The paw now shows on phones and when the site is added to a home screen: `favicon.ico` (16/32/48), 16 and 32 px PNGs, an opaque Apple touch icon, Android 192/512, a maskable icon, `site.webmanifest` and their link tags (the AstroLocator set). Before, only an SVG was linked, which iOS home screens and installed web apps don't use. `scripts/make_icons.sh` regenerates them from `favicon.svg`.

## 2026-12-26 (three results and remembered answers)

- Three results instead of one: your animal, your dog breed and your cat breed (32 entries each, two per personality type, in `animals.py`, `dogs.py`, `cats.py`). One language-model call picks all three and writes each; each pick is validated and falls back on its own. `POST /v1/analyze` now returns `matches` (animal, dog, cat) and `POST /v1/portrait` takes a `kind` and an `id`.
- Three portraits, three ID cards (ANIMAL ID, DOG ID, CAT ID), each downloaded as `animal-id-`, `dog-id-` or `cat-id-` plus the nickname. The three portraits are painted in parallel and fail and retry independently. This triples the image generations per visit.
- Portrait throttle raised from 1 request per second (burst 3) to 3 per second (burst 9), since one visitor now makes three at once. Language-model timeout raised from 15 s to 22 s for the longer reply.
- Remembered answers: once the quiz is complete the nickname and answers are kept in this browser's `localStorage` only. On a refresh the welcome screen offers "Use my previous answers" (straight to the photo, with Back stepping through the questions as usual), "Start a fresh quiz", and "Forget my saved answers". Answers are used only if they still match the current questions, and are validated on the way back in. The photo and the results are never stored. Privacy wording changed to match.
- Browser tests no longer reuse a stand-in API left running from an earlier change.

## 2026-12-26 (mobile and error handling pass)

- Navigation: every step is a browser history entry, so a phone's Back button and swipe-back step through the flow (and Forward returns) instead of leaving the site. The quiz has a Next arrow as well as Back; the photo and the finished card survive going back and forth, and the same answers are never analysed twice.
- The result gains "Change photo" (back to the photo step, keeping the answers and the animal) beside "Start over". On a phone the Download and navigation buttons sit directly under the portrait, and the photo step fits one screen.
- Errors: every API failure is mapped to a title and a sentence by cause (offline, timeout, throttled, busy, photo too big, photo refused, unreadable response) rather than one generic message; API Gateway's JSON 429, a non-JSON 200 and validation-error lists no longer leak raw text. Failed analysis opens a pop-up with Try again; a failed portrait is explained in place and the written result stays. Requests time out (15, 30 and 45 s) and can be cancelled; leaving a screen cancels its request.
- A photo that can't be used (not an image, corrupt, empty, HEIC this browser can't open, over 30 MB) is explained before anything is sent, and never replaces a good photo already chosen.
- Fixed at 320 px wide: the spectrum circles and photo buttons no longer squash into ovals.
- Browser tests moved to their own ports (:8001, :5174) after a test run was found reusing a dev server with real keys. 50 browser tests now cover navigation and every failure above.

## 2026-12-26

- First build (Alpha): a nickname, 16 everyday questions (8 multiple choice, 8 five-step spectrums, four per personality axis, none of them direct), a selfie, then the result and an AI portrait of the person with their animal.
- Language model (OpenRouter, `YAID_LANGUAGE_MODEL`) picks one of 32 roster animals and writes the title, description, strengths, quirk and the portrait scene; it falls back to the profile's own animal if the model fails. Image model (Gemini Interactions API, `YAID_TEXT_TO_IMAGE_MODEL`) draws the portrait from the selfie, with `store=false`.
- Scoring is deterministic (`quiz/scoring.py`); the model only sees the profile and the answers, never the photo.
- The Animal ID: a white photo frame, the portrait in the middle, the animal bottom left and the nickname signed in cursive bottom right, downloaded as a PNG made in the browser.
- UK-only access (`server/restrictions.py`): everyone else gets a bare 403 with no explanation; the client replaces the app with a plain 403 page. `/v1/health` stays open for the deploy check.
- Stateless: no database, no storage, no accounts. The selfie is shrunk and stripped of metadata in the browser and used once.
- Infrastructure copied from AstroLocator's layout: one Lambda behind an HTTP API (tighter throttle on `POST /v1/portrait`), Terraform with a bootstrap stack, OIDC deploys, GitHub Pages client. Nothing has been applied to AWS; the deploy workflows are inert until their repository variables are set.
- Added the `ui-ux-pro-max` Claude Code skill (`.claude/skills/`), used for the design system (claymorphism, Fredoka and Nunito, warm orange).
