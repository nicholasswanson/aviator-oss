# Field notes • 2026-12-26

## Question

Can someone go from an unfamiliar codebase to a defensible program outcome and review the resulting work? The original viewer found six detailed paths in each of two private source samples. It only traced actions on one of 30 routes in one sample and two of five in the other. The initial map overemphasized the most traceable interactions. No automatic browser observations were available.

The first quick fix grouped pages by naming conventions. It incorrectly treated a sports schedule as a personal calendar. The next pass separated goals, screens and actions, and added a source-reading step for an existing coding agent. We checked exact file and screen references, then compared goals with an answer key. Only an independent evaluation can judge the meaning of those references.

## Experiments and corrections

| Sample | What the first pass exposed | What changed |
| --- | --- | --- |
| Existing analytics subset | Six interaction paths concentrated in one area. A style edit marked all six as changed. | Five agent-proposed goals span 30 indexed screens. Scope, ratings and historical continuity still need direct checks. |
| Existing workflow subset | Undo and navigation were traceable. The list of inferred actions missed the purpose of a new stage transition. | Four proposed goals span six indexed screens, including a supporting component. A pending side effect is a question. There is no proof of external completion. |
| Orchard, class scheduling | One broad booking group conflated reserving and managing a place. The schedule was unassigned. | Separate finding, reserving and managing. Test full sessions, cancellation and an empty filter. |
| Beacon, order fulfillment | Picking and prioritization were unassigned. There was an invented return capability and unrelated checks appeared on all screens. | Scope the interpretation to the local task and keep the exception path in view. A second pass grouped order preparation, prioritization and dispatch. |
| Field, newsroom | Blind pass found four screens, zero of three outcomes and zero of three boundaries. The label “reports” was interpreted as analytics. | The fixture author mapped submission, editorial decisions and publication against source. This was calibration. Further rules learned from the same examples count only as regression coverage. |
| Coast, vocabulary | Blind deterministic pass identified all three screens and abstained on goals. It scored 0/3 on both outcomes and boundaries. | A separate agent saw only the checkout and the normal mapping brief. The independent fixture author scored 3/3 on goals and 3/3 on boundaries against a previously sealed key. The public example clarifies two ambiguous phrases after scoring. |

Orchard and Beacon are calibration samples. Their first scanner was frozen before reading the key, but both checkouts were still being assembled at first inspection. The completed versions were run again with that frozen scanner. The fourth exercise used a separate mapping agent with no answer-key access. A single successful blind agent exercise does not establish a general accuracy rate. A mapped screen count measures references only.

## Actual program runs

The agents worked from Aviator briefs in isolated local Git repositories. The operator role was simulated for these exercises. No branch was pushed or merged into a pilot application.

- **Change plans without losing a place.** The first committed change passed eight tests, the production build and browser checks. Independent review reproduced an old confirmation link moving a replacement reservation for the same class. The operator requested a revision through Aviator. The second branch kept the first attempt, introduced per-booking identity and migrated older seats. All ten domain tests passed. A separate replay against the production preview at widths 390 and 1280 checked Back, abandonment, a full destination, an empty day, cancellation in a second tab, stale links, a new transfer and a separate waitlist. A simulated review accepted the second revision. Cross-member inventory remains untested.
- **Make shortage recovery auditable.** The baseline lost the reason after an order was released. Three new checks failed before implementation. The returned branch passed all six tests. The agent checked repeated holds, blank notes, stale submission, shipment history after reload and an uninterrupted shipment at widths 320, 375 and 1280. An independent check exercised the actual event handlers against a modeled DOM. The exercise passed a simulated local review. Browser storage cannot supply an organization-wide audit trail.
- **Transport and persistence.** A separate disposable clone exercised a preset command through a phone-width browser. The test executable read the brief and committed a known test change. The operator opened source, created a program and task, saw running and review without a manual transition, inspected the actual diff, recorded evidence, accepted and closed the program. The closed state survived a reload. This transport test used a deterministic executable. The two implementation exercises above used real agents through the prepared-branch route.

## Change classification

The earlier scanner reported only broad file overlap on eight historical patches. Five now match a specific source anchor. Three stay in related context. In controlled in-memory tests an unrelated style edit stopped creating six evidence alerts. A callback rename preserved the five affected identities. Removing or guarding a reset revised a single path without deleting it. Older discovery snapshots still replay. See [the continuity notes](continuity.md) and [the executable cases](../tests/continuity.test.mjs).

## Repeat and improve

1. Have one evaluator build a small unfamiliar product. Freeze a separate key with three outcomes, one boundary per outcome and a program. Keep it out of the checkout. Save the baseline with `node cli.mjs scan ../product -o baseline.json`.
2. Generate a brief with `node cli.mjs map-brief ../product -o brief.md`. Give another agent just the brief and checkout. Keep the first proposal unchanged. Validate both views with `node scripts/replay.mjs ../product proposal.json comparison.json`. The script refuses to overwrite an earlier comparison. Files may contain private information.
3. Score an outcome only when its human purpose is recognizable and the evidence is relevant. Score a boundary independently when the condition and consequence are accurate or posed as a specific question. Require all three outcomes, at least two boundaries, no invented observations and a usable starting view. Record false claims separately. Code verifies references. A reviewer scores meaning.
4. Use the proposed program to drive a real branch. Check success, interruption, stale evidence, requested changes and recovery. Replay the change on both a phone-sized and desktop viewport, preserving what remains uncertain.
5. Write down the smallest failure, add a neutral regression, change the implementation, and rerun `npm test` and `npm run replay`. Keep failed trials. Update the decision log, this document and agent guidance. Use a fresh holdout before claiming improvement beyond calibration.

The next worthwhile test is an experience lead operating a real multi-person repository without coaching. Measure time to the first useful program, misleading proposals and scope repairs after a merge. This round used agent simulations, no usability study.

## Returning after a week

The [return test](return-test.md) follows the next round from two failed cold reads to a whole-product view. It records three revisions, two unfamiliar checkouts, two existing products, isolated branch tests and a final public example. Reuse the protocol and reserve new cases for evaluation. The implementation checks are in [return.test.mjs](../tests/return.test.mjs).

## Reading the map on its own

The [spatial test](spatial-test.md) adds a location and connection question. Removing the adjacent briefing exposed a failure in the earlier design. A new florist repository forced the map to distinguish separate work on two journeys from a policy affecting both. The public example preserves that exercise using fictional activity. For the next round, try a larger product with at least three journeys and observe a person starting a program across two of them without guidance.

## Product areas before journeys

The [area test](area-test.md) records four iterations and a blind print-shop interpretation. One proof queue supports two independent journeys. The area model assigns approval to a single place and preserves both paths. This replaced the earlier requirement to read every explanation on the landing screen. Repeat the two timed reads with a new product. Observe a real operator deciding how to group an unfamiliar workflow, then verify that a remap preserves their choice.

## Reconstructing a product over time

The [historical product experiment](product-history.md) replays 18 selected public revisions, seven simulated workspaces and five separate program branches. The major miss was a change to cancellation eligibility behind unchanged screens. Retain the before-and-after check, including source revisions that add no new route. Measure whether a person can use evidence to choose a program and distinguish a tested simulation from a released change.

## Zoom from areas to evidence

The [continuous zoom exercise](area-test.md#continuous-zoom-and-activity-version-07) covers viewport-scoped time, shared workflows, the change in Billing eligibility, the responsive layout and the difference between a recorded change and current work. The [model regressions](../tests/depth.test.mjs) protect file provenance, history visibility, shared journey membership and the absence of fictional agent activity in the historical viewer.

## Free zoom and interfaces

On a 1280 × 820 software-rendered WebKit viewport, repeatedly sending 46 small wheel ticks over Links used to move the target about 393 CSS pixels. The revised map preserves the browser event coordinates throughout the zoom. For integer event coordinates the measured projection error stayed below 0.001 CSS pixels over the whole route through PR #3920. The apparent error can reach about a pixel when synthetic input rounds a fractional node position.

A first pass spent less time in JavaScript but still dropped frames. A comparison with the label blur removed reduced the median frame interval from 50 to 27 ms in that run. A repeat with flat label backgrounds measured 30 ms. Timing varies on the shared renderer. Actual device frame rates may differ.

The [screen exercise](area-test.md#free-zoom-and-screen-inspection-version-08) exposed a second drift source. Capping a board at full size caused its contents to slide under a stationary pointer. The new transform kept a folder tile within 0.001 CSS pixels at 2.13×. Short screens now page through smaller sets of folders. Source selection, search, local creation, reset, switching dates, connecting and disconnecting an app, and program scope were checked in WebKit. Pinch input was simulated. Physical device feel remains unmeasured.

## Replaying the interface, version 0.9

[Screen history](recording.md) replaces the hand-authored Dub examples. Six route components were rendered in Chromium at 18 commits in two layouts. The 216 images produced 40 distinct files. The Folders route file stayed identical. The captures changed once. Plan produced five desktop differences and six phone differences. Registration changed from “Email” to “Work email” between the May 18 and June 6 samples.

A separate disposable site kept one HTML blob across four commits. A stylesheet edit and a script edit each changed the picture. A documentation edit did not. A later missing stylesheet caused both captures to be skipped. Deleting and restoring the page retained the pending selection without carrying an image across a gap. A fresh Git export reproduced all twelve images for the first Dub checkpoint byte for byte in the same environment.

Browser checks covered Plan, Folders and registration through the full series at 1280 × 850, 390 × 844 and 320 × 568. They verified the commit, image, file link, camera position, reverse scrub and URL restore. Additional checks covered a real slider drag, pointer zoom inside a capture, viewing the file, scrolling a long screen, starting a program and the transition between Upgrade and Free trial. The independent reader identified the correct workflow, date, source and sample data. Browser emulation leaves physical device feel unverified. Dynamic server state and inactive overlays remain outside this case study.

## Automatic interface discovery

December 29, 2026 · Aviator 0.10

The question was whether an operator can point at a new checkout, see its real interfaces and follow an agent edit without defining any screens. Each of three independent reviewers inventoried one unfamiliar application at a pinned commit before the first run. Each then graded every iteration for that application. They checked the running application, source pairing, screenshots and gaps. The answer keys stayed out of the discovery process.

The gates applied separately to each repository. Find at least 95% of the inventory and render at least 90% on each layout. Show at least three meaningful same-route states, including an authenticated state where applicable. No guessed screens, hidden failures or page-specific rendering code. Edit real source in a disposable copy. Verify the new and old interfaces, source identity, selected state and highlight accuracy through the timeline.

| Pinned application | Templates found | Screens found | Desktop | Phone | State probes | Passing round |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Material Kit](https://github.com/minimal-ui-kit/material-kit-react/tree/69e780a40c455d664b2e13c525faf1d492a072a7) | 6/6 | 6/6 | 6/6 | 6/6 | 3/3 | 6 |
| [Starter Blog](https://github.com/timlrx/tailwind-nextjs-starter-blog/tree/b45bef66b40c63b6f57c15ee8cd090682238df4c) | 9/9 | 34/34 | 32/34 | 32/34 | 3/3 | 5 |
| [Bulletproof React, Vite implementation](https://github.com/alan2207/bulletproof-react/tree/9506629ed003a561c6627735480cce4994244bb4/apps/react-vite) | 9/9 | 9/9 | 9/9 | 9/9 | 8/8 | 4 |

The counts held at both revisions. The layouts were 1080 × 600 and 390 × 520 with vertical scrolling. State probes count classes across the two layouts. Material Kit counts its linked 404 and Bulletproof counts its declared wildcard. The blog’s separate custom fallback was rendered and checked outside its 34 canonical pages. Eighteen page-one aliases matched both sets of image bytes. Two invalid prerender candidates returned 404. The two missing articles were the GitHub Markdown guide and the introductory post with inaccessible image assets. They remain gaps in both layouts. The article with the local mountain banner passed after correcting capture readiness.

### What failed

| Round | Observed problem | Change |
| --- | --- | --- |
| Baseline | Material Kit matched four of six page files, the blog reported five concrete URLs and the collaboration app matched no exact pairs. No automatic framework captures. | Read nested router declarations, imports, prerender manifests and runtime links. |
| 1 | A cropped catalog, misleading sort labels, unpainted banner, incomplete external panel and empty discussion workspace. | Check visible content, preserve long documents, exclude ambiguous controls and use supported local fixtures. |
| 2 | The first two Vite inventories filled out. The decoded banner still painted white. A tooltip looked like a state. | Inspect screenshot pixels, discard tooltip-only changes and render a fresh checkout per commit. |
| 3 | A browser closed while processing the blog. Four dashboard defaults were missed under load. Eight collaboration images changed solely because of timestamps. A moving source branch shifted the screen. | Lower concurrency, retry failures, freeze mock creation time and anchor the visible board on scrub. |
| 4 | Only login changed in the collaboration app. A dashboard filter sometimes failed to open. Small raster changes incorrectly highlighted two scopes in each of the other projects. | Retry missed interactions, report state gaps and measure image differences separately from byte identity. |
| 5 | Replaying the identical blog archive with contrast-weighted comparison isolated About. The dashboard met coverage but a chart still highlighted Home. | Wait for matching frames of JS charts and video. Flag unsettled output. Restrict text entry to search fields. |
| 6 | Material Kit isolated User. Both builds rendered every screen and sampled state. | Keep the original images and compare the same selection on both dates. |

### Mutation and replay

All three applications used the same [explore command](recording.md#explore-a-trusted-web-project) with an empty output directory and watch mode. No application choice, route list, scenario file or hand-built component was supplied. The monorepo selected its standalone Vite package. Other implementations were outside that inventory. Each mutation was a separate local Git commit. No change went to the upstream repositories.

| Local change | Recorded source | Observed result |
| --- | --- | --- |
| `998870c8` | `src/sections/user/view/user-view.tsx` | “New user” became “Invite teammate”. Only User lit up. The Company sort stayed selected while scrubbing. |
| `afa0d6a8` | `layouts/AuthorLayout.tsx` | “About” became “About the author”. Only About lit up. Both other mobile differences were tiny raster changes. |
| `520bb2ee` | `apps/react-vite/src/features/auth/components/login-form.tsx` | “Register” became “Create a team account”. Only Login lit up. All 31 unaffected screenshots matched byte for byte. |

The page entry files stayed identical. The watcher rebuilt the applications from the new commits. Five selections per application and layout checked the revision, PNG, source and camera position. The dashboard and collaboration app also kept a state selected through a round trip. A fourth, neutral Vite fixture changed only a stylesheet. The open loopback viewer refreshed and scrubbed back to the initial appearance. The small regression cases are in [explore.test.mjs](../tests/explore.test.mjs).

### Boundaries

These are three measured applications and two framework families. The blog logged React hydration recovery warnings. The reviewers checked the resulting screens and interactions, without claiming that the application hydrated flawlessly or its external media played. The phone dashboard has upstream horizontal table clipping. The collaboration app used its existing mock backend with one administrator. Its phone user menu and non-admin permission states were outside observed coverage. Dynamic values, protected routes, flags and accounts can expose additional states. Store reports privately, check the visible evidence and keep missing coverage explicit. A future blind run should include an application with real server-side authentication and no mock provider.
