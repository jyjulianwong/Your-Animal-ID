# Changelog

Dated entries, newest first. No release versioning.

## 2026-12-26

- First build (Alpha): a nickname, 16 everyday questions (8 multiple choice, 8 five-step spectrums, four per personality axis, none of them direct), a selfie, then the result and an AI portrait of the person with their animal.
- Language model (OpenRouter, `YAID_LANGUAGE_MODEL`) picks one of 32 roster animals and writes the title, description, strengths, quirk and the portrait scene; it falls back to the profile's own animal if the model fails. Image model (Gemini Interactions API, `YAID_TEXT_TO_IMAGE_MODEL`) draws the portrait from the selfie, with `store=false`.
- Scoring is deterministic (`quiz/scoring.py`); the model only sees the profile and the answers, never the photo.
- The Animal ID: a white photo frame, the portrait in the middle, the animal bottom left and the nickname signed in cursive bottom right, downloaded as a PNG made in the browser.
- UK-only access (`server/restrictions.py`): everyone else gets a bare 403 with no explanation; the client replaces the app with a plain 403 page. `/v1/health` stays open for the deploy check.
- Stateless: no database, no storage, no accounts. The selfie is shrunk and stripped of metadata in the browser and used once.
- Infrastructure copied from AstroLocator's layout: one Lambda behind an HTTP API (tighter throttle on `POST /v1/portrait`), Terraform with a bootstrap stack, OIDC deploys, GitHub Pages client. Nothing has been applied to AWS; the deploy workflows are inert until their repository variables are set.
- Added the `ui-ux-pro-max` Claude Code skill (`.claude/skills/`), used for the design system (claymorphism, Fredoka and Nunito, warm orange).
