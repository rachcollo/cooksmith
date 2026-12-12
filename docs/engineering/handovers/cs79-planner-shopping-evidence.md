# CS-79: Generated plan Shopping evidence

- **Date:** 2026-12-12
- **Branch:** `fix/cs-79-planner-shopping-evidence`
- **Target:** `main`
- **Verified baseline:** `e5f200cfc5f47418c3042ecd8abe7e64a4ae6469`
- **Status:** Implementation for review; production acceptance pending.

## Objective and product impact

Save generated meal-plan ingredients without making the household repair synthetic
Shopping validation errors. Preserve exact source amounts and existing purchased
evidence. Continue to show the same grouped purchases in the app.

## Changes and release

- The Supabase Shopping adapter sends each source's full storage label and exact
  amount, rather than a clipped display label or a floating-point group total,
  to the existing plan reconciliation and ingredient refresh RPCs.
- The adapter test exercises the actual request body with recipe-derived inputs.
  The database test exercises the old rejection and new reconcile/retry against
  the unchanged RPC.
- No migrations, generated types, Edge Functions, permissions, third-party
  dependencies, new setup or production writes. Cost: A$0/month.

## Verification

Local preflight, documentation command audit, formatting, lint, type-check,
1,331 tests (6 skipped), and production build passed. The new adapter regression
fails against the previous implementation. PostgreSQL and Playwright suites
require the isolated CI runtime; the authenticated hosted journey is unverified.

In a disposable household,
apply a generated plan with an existing dinner and a recipe with the synthetic
label/decimal fixture, then reload Plan and Shopping. Reconcile the same recipe
again and check the contribution IDs and exact total. The local HTTP fixture is
synthetic and does not establish which source failed in the reported household.

## Limitations and rollback

No production replay or cleanup of partially saved dinners. The existing
multi-request Apply and Replace flow is not atomic; CS-114 covers that broader
behaviour. The RPC still rejects unsupported source data and out-of-range
quantities. Do not ask the reporter to use Replace to retry. Revert the app
commit if needed; there is no database migration to roll back.

## Next milestone

CS-110 allergy-aware planning, after this PR is reviewed and accepted.
CS-113 private imports follows in its own reviewed change.
