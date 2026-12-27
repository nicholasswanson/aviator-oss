# Keeping an action recognizable

Discovery v3 identifies an action by its starting context, role, event and a control discriminator. A selector, lookup input, view choice or visible label can distinguish siblings. Dynamic rows take their name from the selected object or the detail view. Private callback names, line numbers and the inferred destination stay out of the action key. The ordered actions identify a path.

## What the timeline means

- **Revised** means the inferred reading changed. An explicit reset, a guarded reset and a missing reset have different readings. For guarded or unresolved cases the destination is unknown. The operator should try both an item that still matches the filter and one that drops out.
- **Evidence changed** means a cited source location or traced expression changed. An unrelated edit elsewhere in that module no longer triggers this signal. A patch can still identify the exact line of a restyled control for visual review. Broad file matches stay in related context.
- **Appeared or disappeared** means the scanner gained or lost a connection. A missing path alone cannot establish that a feature was removed.

The scanner can associate an edit with a detail view after a reset is removed when it traces the input through local expressions into a selected-item lookup. A control that loses its only traceable connection can still disappear. Renaming state or changing ambiguous sibling controls may change an ID. Runtime guards, competing writes, deferred callbacks, external stores and data eligibility need independent checks.

## Compatibility and retesting

Format 1 archives remain readable with the same parser. The viewer maps unambiguous v2 keys to v3 in memory, prefers a v3 scan of the same source, and keeps older readings intact. A comparison crossing scanner versions sets `inferenceChanged`. Older records retain file-level fingerprints. An old key that cannot be reconstructed stays separate.

Run `node --test tests/continuity.test.mjs` to replay a callback rename, a presentation edit, a lost reset, conditional resets, a threshold change, an unrelated patch and a v2 archive. These are checks of source inference. They do not run the scanned product.
