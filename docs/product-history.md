# Dub as a historical case study

Open the [product map](https://aviator-oss.vercel.app/). This is a study of selected public code revisions in [dubinc/dub.link](https://github.com/dubinc/dub.link). The hosted example includes Git metadata, source links, an interpretation of changes, and a separate fictional simulator. It does not run Dub or access its customers. An observed commit date cannot establish availability to customers.

## Try three decisions

1. [Inspect Billing on October 6](https://aviator-oss.vercel.app/?at=2026-10-06&area=billing). Can someone with an overdue invoice find cancellation? Open the green note, inspect the commit, and use **Compare checkpoints**. The [October 6 change](https://github.com/dubinc/dub.link/commit/92d6115c5a9b3be4e70bf0fca2063356dcde2428) changed one server file. A source change can matter even when every route stays the same. Try the synthetic Halftone workspace at September 30 and October 6. Its available actions change while the invoice remains overdue.
2. [Start with April 17](https://aviator-oss.vercel.app/?at=2026-04-17&area=billing). Move one step forward to April 23. Free trial appears as a workflow and a new journey becomes available. Follow that journey, then inspect May 17 to see how email eligibility changes who can try a plan. Ask how to explain a missing offer to a teammate.
3. [Open the payout experiment](https://aviator-oss.vercel.app/lifecycle/?experiment=payout). Juniper has ended its subscription and still owes a partner $80. Review and confirm the balance, then check what happens if you try again. Use **View baseline** to compare the original action. In **Programs**, choose the payout experiment and **Start follow-up**. Edit the scope and objective, save and add a task.

On a phone the people icon opens simulated **Customers** and the folder opens **Programs**. Use the clock to choose among all revisions. The slider snaps to selected commits at equal spacing. The date button opens evidence and the previous map comparison. **Latest** means the last sampled revision, October 6, 2026.

## Evidence and limits

| Layer | What the viewer uses |
| --- | --- |
| Historical source | 18 real commits, January 15 to October 6, 2026. Each has a UTC timestamp, file paths and blob IDs from the application route tree and selected changed code. No upstream code bodies are bundled. There are 101 route entries at the first checkpoint and 115 at the last. Entries include redirects and nested routes. |
| Product interpretation | Seven product areas, up to 18 workflows and nine overlapping journeys. A reviewer read selected patches chronologically, without later diffs in that pass. The catalog, workflow rules, links and impact were then curated and checked. This is not a measure of fully automatic discovery. Unassigned screens stay available in the evidence inventory. |
| Customer activity | Seven invented workspaces and 60 dated events. Only activity through the selected UTC day is visible on the map. A first tracked click counts as activation. Launching a partner program counts as expansion. A scheduled cancellation differs from a subscription ending. A workspace that returns still counts in historical endings. These examples cannot establish conversion or churn rates. |
| Agent experiments | Five separate branches in a disposable Git repository containing the original simulator. The previews use the branch implementations separately. Test counts come from the recorded run. Text conflicts come from a pairwise Git check. No branch was merged, approved or deployed to the upstream product. |
| Planning | A historical plan is local to this browser, product and full commit ID. The Programs list links to plans stored at other dates. Changing the map cannot move a plan to a new code revision. Static pages prepare briefs and export plans. Agent dispatch requires an explicit local action on a matching checkout. |

A revision's **Changed** marker covers the selected commit. The counts of added, removed and edited route files compare the two complete route inventories, including all code between them. Renames can appear as additions and removals. Other changes between those dates are outside the selected interpretation. A question is a suggested check. Lab tests cover the fictional model. The current example provides no real deployment or user telemetry.

## Build and reproduce

Run from Aviator with Node.js 22 or later.

```sh
npm ci --ignore-scripts
npm test
npm run site
python3 -m http.server 4188 --bind 127.0.0.1 --directory dist/public
```

Open [the built site](http://127.0.0.1:4188). Serve the entire directory over HTTP so the customer lab can load its modules and data. The static entry and local live viewer serve different uses. Use `node cli.mjs serve ../repo` on a current working checkout to dispatch real work.

### Verify the manifest against Git

Use a local clone with history reaching the selected commits. No checkout of an older tree is required.

```sh
node scripts/checkpoints.mjs ../dub examples/history/dub.json
```

The script reads each commit time, the Next.js page inventory and the cited file identities. It verifies that each cited file changed at that commit and checks the resulting manifest. A third argument writes a new capture to a previously unused filename for comparison. The original dataset was captured from GitHub trees and commit diffs. Local capture was separately exercised with a disposable repository and a route rename followed by a server-only change.

### Reuse the approach

1. Start with an explicit list of full commit IDs and relevant changed paths. Keep human interpretations separate from raw customer and source data. Select commits in chronological order. Allow an independent reader to see only the evidence up to that point.
2. Use [the manifest](../examples/history/dub.json) as the shape. Supply a repository, project ID, title, product purpose, relative root and route directory, and chronological frames. For a new capture the values inside each frame's evidence object can be null. The script fills file hashes, UTC times and page deltas. Its current adapter reads Next.js App Router page.tsx files.
3. Define the product vocabulary in a separate catalog like [the example](../examples/history/product.mjs). Each workflow has one area. Paths match complete segments after route groups are removed. A terminal dollar sign requests an exact match. The zero-based `from` and `changes` entries control when a goal, journey, label or interpretation becomes available. Review unmatched screens explicitly.
4. Compose a JSON book from the manifest and catalog as in [build.mjs](../examples/history/build.mjs). The CLI accepts JSON only. Set customers and experiments to empty arrays if no synthetic examples exist. A workspace entry is `{"editions":"./book.json"}`. Use `node cli.mjs scan -w workspace.json -o review.json` or `node cli.mjs export -w workspace.json -o index.html`. The history viewer is static. Interactive experiments rely on separate lab files in the site build.
5. A portable plan exported at a checkpoint carries the revision and exact screen paths. For a full clone named Dub at that commit, use `node cli.mjs import ../dub --input plan.json`. If a source is missing, outside scan limits, duplicated or renamed, inspect the scope and relink before starting work. Check the brief and the branch separately. Never run untrusted product code just to index it.

## Test record

The small discovery baseline used 26 selected files at the October 6 change and its parent. Sixteen route entries remained identical. A changed file fingerprint exposed the edit. Unassisted route discovery missed the cancellation consequence and produced a generic grouping. After a reader linked the endpoint to the workflow, the impact was visible only after its cited revision. This motivated checking both route inventories and selected backend diffs.

Five tasks were dispatched through Aviator in separate worktrees on the same synthetic base. Their 18 branch checks passed independently. Git reported three conflicting pairs among the ten possible combinations, all between the pause, payout and trial variants. They modify common lifecycle logic. A clean textual comparison does not guarantee that two proposals work together. Two disposable negative controls tested the suite. Blocking settlement after expiry broke two payout checks. Hiding cancellation in a payment warning broke both reminder checks. Restoring each copy returned its suite to green.

The first independent reads found a clipped top branch, ambiguous extra counts and an unclear test connection. The second exposed a short-phone ambiguity between testing and a review request. The revised labels identify a lab test and an open question. A fresh reader on the 320-pixel view found the seven areas, the date control and the open cancellation question in the two separate 30-second reads. These were agent evaluations. Human discoverability of the toolbar remains unmeasured.

Browser checks included 384 combinations of window size, revision and area, the 18 commit links, the seven customer histories, separate previews, and creating, reloading and exporting a program. The first geometry pass found one collision at tablet width. The revised pass had none. Test on a physical phone and check later product behavior before acting on the interpretations.
