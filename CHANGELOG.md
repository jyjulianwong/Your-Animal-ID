# Changelog

Dated entries, newest first. No release versioning.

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
