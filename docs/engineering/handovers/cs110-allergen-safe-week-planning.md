# CS-110: Household ingredient checks in meal planning

- **Date:** 2026-12-12
- **Branch:** `feat/cs-110-allergen-safe-week-planning`
- **Target:** `main`
- **Verified baseline:** `37414b9ec047272d9dde09f0d2f30161ce1af876`
- **Status:** Implementation for review. Production acceptance pending.

## Outcome

Automatic proposals and replacements check recorded household allergies,
intolerances and dietary requirements. Existing dinners and available manual
choices remain visible. A manual recipe with a conflict or without enough
information requires explicit confirmation before the save.

## What changed

- A versioned, deterministic ingredient matcher reads structured rows and their
  original ingredient text. It combines onboarding restrictions with household
  Settings, including every person's allergies and intolerances.
- Automatic suggestions reject recorded matches and exclude recipes without
  usable structured ingredients for households with allergies or intolerances.
  An unavailable Settings read blocks automatic suggestions rather than implying
  an empty profile. Unfilled dates explain the ingredient filter.
- Plan, Recipes quick-add and generated-week manual selection warn before saving
  a recipe that conflicts or is unchecked. Applying a generated week rechecks
  the preferences and proposed recipes before writes.
- Onboarding and Settings explain that the check does not verify packaging or
  cross-contact. Australian labelling context:
  [Food Standards Australia New Zealand](https://www.foodstandards.gov.au/consumer/labelling/allergen-labelling).

## Validation and release

Unit fixtures cover available allergen choices, derivatives, free-text terms,
false positives, shared recipes, known dietary conflicts and unavailable
preferences. Integration covers changed allergies before Apply with no writes.
Chromium smoke fixtures exercise exclusion and explicit manual confirmation
at 320px and desktop with axe. The hosted signed-in workflow must be verified
with synthetic data in an isolated environment; the previous production merge
did not approve a Preview configuration change.

No database migrations, Edge Functions, dependency or provider changes. The
filter uses existing recipe and household permissions. No household data is
added to logs or fixtures. Cost: A$0. Roll back by reverting the app commit.

## Limits and next work

This is an ingredient screen, not an allergy guarantee. Ingredient lists can
be incomplete, packaged products can change, and cross-contact cannot be
determined from a recipe. The planner transaction and Replace safety work are
separate (CS-114). CS-113 follows only after this PR is accepted. No beta invites.
