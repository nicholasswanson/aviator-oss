# Can someone read the product from the map alone?

An experience lead comes back after a week away. Give them the first viewport of the product map. Hide any separate briefing, list or inspector. Allow the normal map controls, date, node labels and attached annotations. The reader gets no scroll, click, source, answer key or conversation history.

## What counts as a pass

Keep the four questions from the [return test](return-test.md) and add one that requires reading the connections.

1. What are people trying to do, from their initial need to the outcome? Name both journeys when there are two.
2. What changed for them in the period shown? How certain is the release?
3. What work is underway? Distinguish edits, plans and missing coverage.
4. What does a person need to decide or check? Include the downside of a proposed choice.
5. Locate each signal. Trace a specific relationship on the map or identify the place to begin acting on it.

Require all five in the first read within 30 seconds. Check the answers against a separately prepared key. Reject invented releases, activity or decisions. Require both a positive case with active work and a review, and a case in which activity is unknown. A visible collision can fail an otherwise correct read.

The protocol was frozen before the redesign. Its SHA-256 digest was `23ba72476d7bc0766472f1d47ea1ecd68efc6944bdd22b1e2987d9b5f34b089e`. Each screenshot went to a fresh independent agent. Time runs from requesting the image to recording the first account. Initial spatial reads allowed up to 90 words for the added location question. Additional checks used the earlier 65-word instruction, including on the public example.

## What failed

| Version | Independent read | Result |
| --- | --- | --- |
| Previous map without its briefing | Phone, 4.0 s | Failed. Two journeys were recognizable. The reader could not identify the change, work or decision from the markers. |
| First spatial revision | Phone, 3.4 s. Desktop, 4.35 s | Both readers traced the shared stock question. Desktop labels collided and phone lines ran through text. Failed the visual check. |
| Second spatial revision | Short phone, 2.96 s. Desktop, 30.002 s | The short phone still had lines behind words. A desktop title crowded the last step. The desktop response exceeded the limit even though the reader scored it a pass. |
| Third spatial revision | Independent reads below | Passed. Labels are measured before routing. Text masks keep connectors clear of words. The small screen uses two stacked, linked groups. |
| Public example review | Three additional readers | One reader interpreted reserving stock as selecting stems. The label now specifies what the ticket displays and what happens to stock. Desktop title masks now follow the text itself to reduce gaps in connectors. Affected views were tested again. |

## Evidence used to score the map

One agent made a new florist checkout and a separate key. A different agent interpreted the checkout from the normal mapping brief before the key was opened. The key's SHA-256 digest was `4db5e4a2b54c474adfc44059067eb7f5ba0a9171a0f9d09a13691a69321336c0`. The ordinary branch had seven passing tests. A separate worktree held an incomplete personal-message change with eight passing tests. Another held a reported reserve policy with ten passing tests. The policy awaited human judgment. Both worktrees stayed separate from the ordinary branch.

The release and quiet-week cases used two existing project snapshots. The public version of the florist uses synthetic dates and work, with a suggested check. It carries no private program or approval. It is now a regression example. Choose a new product for the next unfamiliar checkout.

| First viewport | Seconds | Evidence correctly located |
| --- | --- | --- |
| New checkout, 390 × 844 and 1280 × 800 | 4.1 and 3.49 | Pickup time in code with release unknown, message work on the delivery slip, one tradeoff connected to both stem choices. Refusing fillable orders would preserve stock for breakage. |
| Released change, 390 × 844 and 1280 × 800 | 3.2 and 3.21 | A dated release on one journey, an unresolved comparison question and a separate second journey. Agent activity was unknown. |
| Quiet week, 390 × 844 and 1280 × 800 | 3.4 and 3.14 | Earlier release distinguished from this week. No open requests at capture. Agent activity unknown. Undo left preparation queued. |
| Studio, 375 × 667 and 1280 × 800 | 3.3 and 3.12 | Cancellation, a separate fabric filter and a choice between longer bookings and wider access. |
| Laundry, 1280 × 800 | 3.25 | Cheaper ready option in code, help for an unmatched load underway, potential savings versus waiting. |
| Vocabulary example, 375 × 667 and 1280 × 800 | 3.1 and 3.2 | Returning a word to practice, shorter sessions and a question about losing prior progress. |
| Final public florist, 375 × 667, 390 × 844 and 1280 × 800 | 3.1, 3.04 and 3.44 | Readers identified the example release, sender messages and the consequence of reserving stock. All traced the same check to both order types. |

All rows passed the five questions. The table reports one read per listed viewport, using the final image when a rendering changed. Byte-identical captures retained their original reads. Readings measure independent agents looking at screenshots. Human task completion, readability on a physical phone and performance on large maps remain open.

## Browser checks

The browser measured the visible labels and nodes for clipping and intersections at ten sizes, from 375 × 667 to 1440 × 900, on each of seven maps. All 70 combinations passed. Connectors can still cross or pass close to labels. A touch test caught a pinch that stopped as the map took control from its child elements. After correction a two-finger spread from 107 to 207 pixels yielded 1.935× zoom.

The browser also exercised panning, wheel and keyboard zoom, fit, search, focus, workflow and source inspection, both alternative views, current work, review, window selection, the calendar slider, path history, program drafts and export. Selecting both appearances of the same workflow put it in the brief once. A disposable clone went through dispatch, a real edit, diff inspection, recorded evidence, simulated operator acceptance and completion. The public order forms were tested together, including a pickup without a time leaving inventory unchanged.

Run `npm test`, `npm run replay` and `npm run site` from a clean checkout. [Graph tests](../tests/atlas.test.mjs) cover binding, ordering, dates and camera math. [Period tests](../tests/return.test.mjs) cover evidence and shared checks. Re-run the screenshot and browser exercises separately. Keep the initial misses and reserve a fresh product and readers for each new round.
