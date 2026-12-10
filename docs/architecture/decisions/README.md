# Architecture Decision Records

ADRs record durable technical and delivery decisions that affect Cooksmith v2. They do not replace the Product Principles or approve new product scope.

## Process

1. Copy `000-template.md` to the next sequential number using a short kebab-case title.
2. Set the status to `Proposed` while the decision is under review.
3. Record meaningful options, consequences, cost and supported Product Principles.
4. Change the status to `Accepted` only after approval.
5. Do not rewrite an accepted decision. Add a new ADR that supersedes it and cross-link both records.
6. Review an ADR when its stated reconsideration trigger occurs.

## Status values

`Proposed`, `Accepted`, `Superseded` or `Rejected`.

See the permanent [architecture decision standards](../../engineering/ARCHITECTURE_DECISIONS.md) for required sections and guidance on when a new ADR is necessary.

## Decision index

| ADR | Status | Decision |
|---|---|---|
| [001](001-existing-repository.md) | Accepted | Build Cooksmith v2 in the existing repository |
| [002](002-v2-integration-branch.md) | Superseded | Use a dedicated v2 integration branch |
| [003](003-greenfield-selective-reuse.md) | Accepted | Use greenfield architecture with selective reuse |
| [004](004-retain-core-platform.md) | Accepted | Retain React, TypeScript, Vite, Vercel and Supabase |
| [005](005-deterministic-logic-separate-from-ai.md) | Accepted | Keep deterministic logic separate from AI |
| [006](006-fortnight-planning.md) | Accepted | Use fortnight planning rather than week-only planning |
| [007](007-shopping-list-copy-export.md) | Accepted | Use shopping-list copy export before retailer API integration |
| [008](008-isolate-v2-database-assets.md) | Accepted | Isolate v2 database assets from the prototype schema |
| [009](009-temporary-main-mvp-workflow.md) | Accepted | Use main as the temporary MVP integration branch |
| [010](010-orchard-editorial-design-system.md) | Proposed | Use Orchard Editorial as the Cooksmith design system |
| [011](011-database-backed-application-admin-controls.md) | Accepted | Use database-backed application administrator controls |
| [012](012-recipe-level-preparation-intelligence.md) | Accepted | Use recipe-level preparation intelligence for Get Ahead |
| [013](013-fail-closed-get-ahead-planning.md) | Accepted | Fail closed when Get Ahead intelligence is unavailable |
| [014](014-purchasing-ingredient-identity.md) | Proposed | Share purchasing ingredient identity across Shopping and Pantry |
| [015](015-shared-lossless-ingredient-structure.md) | Proposed | Share lossless ingredient structure across recipe consumers |
| [016](016-prepared-freezer-reservations.md) | Proposed | Reserve prepared freezer meals without shopping ingredients |
| [017](017-shopping-put-away-receipts.md) | Proposed | Apply shopping to Pantry once using availability receipts |
| [018](018-measured-stock-and-meal-completion.md) | Proposed | Preserve measured stock across buying, put-away and meal completion |
| [019](019-versioned-ingredient-receipt-evidence.md) | Proposed | Version ingredient rules while preserving purchase evidence |

- [020: Durable build admission](020-durable-build-admission.md) (Proposed)

- [021: Reviewed serial legacy build recovery](021-reviewed-legacy-build-recovery.md) (Proposed).

- [022: Supervised serial existing-PR repair](022-supervised-existing-pr-repair.md) (Proposed): bounded manual exception; ordinary pickup stays frozen.

- [023: Merged prerequisites for the bounded #234 repair](023-cs234-merged-baseline-repair.md) (Proposed): release acceptance retained.

- [024: Server-sent household invitations](024-server-sent-household-invitations.md) (Proposed).

- [025: One local CS-79 quantity correction](025-cs79-local-quantity-preparation.md) (Proposed): inactive until reviewed, accepted and merged; publication separately authorised. Number 024 is already proposed by open invitation PR #232.

- [026: Upgrade purchase identity while retaining source and receipt references](026-purchase-identity-v2-stable-sources.md) (Proposed)
