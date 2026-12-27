# What the map remembers

A product goal describes something a person wants to accomplish. A program describes an improvement someone is responsible for delivering. One goal may need many programs over time. A single program can span several goals.

In the vocabulary example a learner wants to remember new words, strengthen recall and return to words they forgot. A program might help a learner focus on the words they missed. That program cuts across practice and the learned collection. It should have a success condition that survives changes to both screens.

## Where information comes from

| Record | Identity and evidence | What can change |
| --- | --- | --- |
| Project | Explicit ID, or a digest of repo or project name. Revision, branch and source fingerprint describe a scan. | Scope may be a whole checkout or a selected subset. |
| Screen | URL, file for a local view, and a discriminator for repeated entries. Links to an indexed source line and nearby imports. | A moved route, section heading or ambiguous duplicate can need relinking. |
| Goal | Stable ID, name, intended outcome, affected screens, supporting files and open questions. | The first pass is heuristic. An agent can propose a grounded interpretation. A saved operator definition wins. |
| Action | Starting state, control context and event. Each path references ordered action IDs. | Destination and certainty belong to a reading of an action. They can change without creating a new action. |
| Observation | A reported method, revision, result and optional source fingerprint. | A stale observation remains history. It cannot confirm a new revision. |
| Program | An outcome, checks, goal IDs and pinned source associations. | Edits are restricted during review and after accepted work. Finish or start another program for a changed objective. |
| Task | A prompt under a program. | A retry keeps the prior branch, returned evidence and decision. |
| Run | Starting commit, its own Git checkout, branch, latest commit and changes. | Running indicates dispatch or manual tracking. A process cannot accept its own result through the runner. |
| Review | Evidence and decision against the reported revision. | A change before acceptance invalidates that evidence. A later merge or release is a separate event outside Aviator. |

## Maintaining intent

1. Keep interface labels and implementation details out of the goal ID. Use the same IDs in a new interpretation pass whenever the purpose survives.
2. Keep the current scope when a program starts. Save a copy of its source associations. Check their fingerprints on refresh. A changed file is a reason to recheck scope, even if the path delta correctly shows no changed behavior.
3. Edit a flagged goal to confirm the evidence or move its references. A missing screen stays visible through the program. New, unassigned screens remain available in the evidence inventory.
4. Keep each dispatched brief. Open questions are part of the handoff. Use explicit observations for accepted behavior. A successful exit or a source association never supplies that observation.
5. Preserve decisions in the local event log. The complete program file is private. A portable plan is deliberately smaller and cannot carry approval or invoke a command.

The network places the product at the center, with goals around it. Small dots count up to seven linked screens. Shared screens and program scope explain the extra links. Distance and angle carry no causal or chronological meaning. Custom placement is personal. The path timeline is a series of discovery snapshots. It does not rewind private program decisions or show live application traffic.
