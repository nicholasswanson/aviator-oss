# Returning to a product area

An experience lead wants to see familiar parts of a product, decide where to look, then inspect a change in context. The home map has no written briefing. The [earlier spatial test](spatial-test.md) required all the detail immediately. That rewarded putting long notes on the first screen and repeating shared steps. The new brief moves explanations behind a click.

## Protocol

Freeze the questions and evidence before the first render. Use a new independent reader for each pair of screenshots. Do not provide the key or the second image in advance. Time from requesting a view to recording the first read. Allow up to 30 seconds for each of two distinct tasks.

1. On the first viewport, name the product and its main areas, locate activity, changes and questions, choose an area and find the timeline. Reject a repeated workflow, a journey title organizing the screen, visible notes or ambiguous status.
2. On the selected area, identify the available change evidence, work and question. Include any cost of the decision. Trace a connection and find the control for related journeys. Limit the answer to the area shown.

Also test the actual clicks, edits and gestures separately. A screenshot read measures an agent's interpretation. It cannot measure human reading speed or task completion. The initial protocol digest was `4804a63c464c06cafd8bdc8d9575641d1bbe6e9a7b99ce04a9c9d520d48ecedf`.

## Iterations

| Attempt | Outcome |
| --- | --- |
| 1 | The desktop reader recognized the structure. On a short phone the pulse was ambiguous, the way into journeys was unclear, and zoom covered the cost of a decision. |
| 2 | Replaced the pulse with a play symbol and exposed a journey count. Reserved space for zoom. Readers could orient, but a neutral line looked attached to a specific workflow. One three-branch arrangement overlapped a title on five desktop sizes. |
| 3 | Rerouted the neutral line and moved extra branches. The release case passed on phone and desktop. A short-phone reader still confused the change and question markers on the public example. |
| 4 | Added one-word state labels to the nodes. No explanatory notes appear until selection. New readers located the signals and found the related journeys. |

## Final reads

| Case | Orientation | Area detail | What the reader identified |
| --- | ---: | ---: | --- |
| Release, desktop | 4.0 s | 4.4 s | Correct area, verified release, missing activity coverage and the consequence of a filter. |
| Release, phone | 4.1 s | 4.4 s | Same evidence and the control for one related journey. |
| Quiet period, desktop | 4.09 s | 4.65 s | A question about undo, no confirmed change in that area and unknown activity. |
| Public florist, short phone | 3.45 s | 3.20 s | Active Delivery, changed Pickup, a check in Inventory and a risk of rejecting orders. |
| Separate florist worktrees, phone | 3.1 s | 3.7–4.6 s per area | Active messages, a pickup change in code, unverified release and an actual review covering both journeys. |
| New print shop, desktop | 3.1 s | 3.8 s | Shared proof queue, proposed handling of failed sheets, unverified release and two related journeys. |

The new checkout was written by an independent agent. A second agent received the ordinary mapping brief and the checkout. Its first proposal matched the frozen key on three product areas, five workflow assignments and two journeys. Both paths visited the same proof approval step. The raw scan identified no routes or controls. This single case shows why interpretation and editable grouping are useful. It does not establish general accuracy. Use a new domain next time.

## Operating checks

Chromium checked 320 combinations of map or focused area and viewport, over eight cases and ten sizes from 375 × 667 to 2048 × 1165. The final geometry check found no clipped or overlapping labels or controls. Some connectors run close to each other on phones.

Browser tests also dragged the day slider with touch input, changed windows, pinched, panned, searched, opened the older path timeline, switched lenses, followed evidence, launched sample interfaces and scoped a program across areas. A reorganization moved two workflows into a new area. Both journeys and the updated scope survived a reload and plan export. A disposable checkout completed dispatch, a known edit, diff inspection, recorded evidence, simulated acceptance and closure.

Run `npm test`, `npm run replay` and `npm run site` in a clean checkout. Repeat the independent and browser checks separately. The [area tests](../tests/areas.test.mjs) check the model, including stale sources, stable ordering and changes over time.

## Continuous zoom and activity, version 0.7

The first read asks for the product, its real central area, areas with recorded changes and dates, evidence of ongoing work, and the way into Journeys and the timeline. The second read asks for Billing's concrete change, its unresolved consequence, where to go deeper and which dates belong to the view.

The frozen case was Dub on October 6. Workspace connects six other areas. Billing and Payouts changed in the prior 30 days. The latest code change allows cancellation with an overdue invoice. An owner might still miss Cancel behind the payment warning. The consequence is unintended renewal. The demonstration has no live agent feed. Billing touches eight of the 18 sampled changes.

- First mobile read identified the correct areas and dates. The October date crowded zoom controls and the change title did not look actionable. Reserved space and added a chevron.
- Second mobile read found the dates and the unresolved risk. Gray timeline dots were ambiguous. Added the matching count out of the full number of revisions.
- Desktop read correctly interpreted 8 of 18. The title named the topic without clearly stating the change, and the journey count could be confused with the number of branches. Rewrote the title, labeled related journeys and kept hub links neutral.

The final independent phone read identified the new API behavior, unresolved UI risk, related journeys and eight applicable dates. The same color applies to related events on the full time strip and recent changes on the map. The date menu explains the two intervals.

Independent readers were given separate 30-second limits per image. These are agent interpretations, without a human stopwatch study. The same historical product was used as a UI regression. This exercise makes no claim about discovery on a new codebase.

WebKit checks covered 320 × 568, 375 × 667, 390 × 844, 1280 × 820 and 1440 × 900. In the first pass dense trial history hid a change label on small screens. The next pass allowed short offsets and a compact date and revision at tight scales. The repeat covered home, all seven areas and seven detailed workflows at each size. Navigation checks used mouse wheel, mouse drag and simulated two-pointer input. Physical iPhone gestures still need a device check.

For regression, scroll over Links, move the pointer to Find links, then to PR #3920 and finally a source file. Repeat by clicking each node. Both paths must retain the same revision and must keep the map interactive. Move before May 18. Its date remains on the strip, but the change and its source evidence must disappear. Return to October 6, start a program spanning Accounts and Links, change the date and reopen the saved program at the original revision.

## Free zoom and screen inspection, version 0.8

Start in empty space, zoom across several levels and reverse. Track the world coordinate under the pointer each frame. Repeat over a node, a folder tile at more than full scale and a moving pinch. Choosing a branch requires moving to it. Selecting a node is an explicit request to frame it.

Read the Folders screen for 30 seconds. Identify the location in the product, whether the data is real, how to try an action, the file and the number of sampled changes. The independent first read distinguished zero changes to Folders from one change to Find links. On the shortest phone it missed the sample label and could barely see Next. The second review found the provenance, navigation and file relationship clear on 320 × 568, 375 × 667 and desktop.

Open a folder and select the source node. Check that the folder remains open. Verify the actual file and commit. Change the date and return. Example state must stay scoped to a revision. Confirm the folder members page has its own interface. For a change with no direct screen connection, stay with the evidence. In a bundled app, take an action, give control back to the map and zoom out. On other projects, check that indexing alone never fetches a preview.
