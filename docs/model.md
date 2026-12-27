# What the map remembers

A product journey connects an initial human need to a meaningful outcome. Each stage links to a workflow, stored under a stable goal ID. A program describes an improvement someone is responsible for delivering. One goal may need many programs over time. A single program can span several goals.

In the vocabulary example a learner wants to remember new words, strengthen recall and return to words they forgot. A program might help a learner focus on the words they missed. That program cuts across practice and the learned collection. It should have a success condition that survives changes to both screens.

## Where information comes from

| Record | Identity and evidence | What can change |
| --- | --- | --- |
| Project | Explicit ID, or a digest of repo or project name. Revision, branch and source fingerprint describe a scan. | Scope may be a whole checkout or a selected subset. |
| Journey | Stable identifier, a name, an outcome and ordered stages linked to workflow IDs. | An operator edit takes precedence over a proposed journey. A workflow can support multiple journeys. |
| Product change | A statement of the user consequence, the relevant journey and workflow, and one or more indexed revisions. | Date a group by its latest contributing revision. The evidence must overlap the linked workflow. |
| Suggested check | A question, its consequence and a file linked to the workflow. | Hide stale questions. A proposed check never counts as a task awaiting approval. |
| Screen | URL, file for a local view, and a discriminator for repeated entries. Links to an indexed source line and nearby imports. | A moved route, section heading or ambiguous duplicate can need relinking. |
| Goal | Stable ID, name, intended outcome, affected screens, supporting files and open questions. | The first pass is heuristic. An agent can propose a grounded interpretation. A saved operator definition wins. |
| Action | Starting state, control context and event. Each path references ordered action IDs. | Destination and certainty belong to a reading of an action. They can change without creating a new action. |
| Observation | A reported method, revision, result and optional source fingerprint. | A stale observation remains history. It cannot confirm a new revision. |
| Program | An outcome, checks, goal IDs and pinned source associations. | Edits are restricted during review and after accepted work. Finish or start another program for a changed objective. |
| Task | A prompt and optional review question under a program. | A retry keeps the prior branch, returned evidence and decision. |
| Run | Starting commit, its own Git checkout, branch, latest commit and changes. | Running indicates dispatch or manual tracking. A process cannot accept its own result through the runner. |
| Review | Evidence and decision against the reported revision. | A change before acceptance invalidates that evidence. A later merge or release is a separate event outside Aviator. |

## Maintaining intent

1. Keep interface labels and implementation details out of the goal ID. Use the same IDs in a new interpretation pass whenever the purpose survives.
2. Keep the current scope when a program starts. Save a copy of its source associations. Check their fingerprints on refresh. A changed file is a reason to recheck scope, even if the path delta correctly shows no changed behavior.
3. Edit a flagged goal to confirm the evidence or move its references. A missing screen stays visible through the program. New, unassigned screens remain available in the evidence inventory.
4. Keep each dispatched brief. Open questions are part of the handoff. Use explicit observations for accepted behavior. A successful exit or a source association never supplies that observation.
5. Preserve decisions in the local event log. The complete program file is private. A portable plan is deliberately smaller and cannot carry approval or invoke a command.

## The spatial product view

Each large node is a journey. The order of journeys and the numbered steps comes from the saved interpretation and the operator's edits. Opening a task leaves the journey order intact. The map lays out its first two journeys at reading size. Pan, fit the map or open **Journeys** to reach more. Select a journey to focus the map and its updates. Select a step to inspect screens, evidence, related goals and programs.

Two occurrences of the same workflow share one goal ID. A dotted link shows the relationship. A program can involve several goals, and a pending review follows every occurrence of each goal in scope. A suggestion stays in its cited journey unless the proposal specifies `"shared": true` and the workflow belongs to multiple journeys. [The florist example](../examples/florist-goals.json) shows this distinction. Selecting both occurrences for a new program produces one goal in the brief.

The map attaches one leading change, work item and question to their applicable stages. Selecting a label opens the underlying collection. A status without a reliable workflow association stays neutral. In a checkout with no established journeys, the map presents possible workflows without drawing an invented sequence. Custom keeps personal placement and Code groups source by workflow.

Scrubbing moves the end of the change window to a specific calendar day. The snapshot uses the publisher's recorded offset. Local history uses the computer's calendar. A bundle appears only when its last contributing revision is in range. Work and decisions keep their latest state. The separate path timeline replays earlier discovery scans.

## Evidence for a period

The [mapping brief](../src/workspace.mjs) describes a version 1 proposal. The added fields are optional for older maps. See [a complete proposal](../examples/coast-goals.json). The journey list describes user intent. The older, more detailed action graphs remain available in the path inspector. Import proposals with the map command. Import a portable program plan with the import command.

The local Git index reads up to 400 first-parent revisions in the last 36 days. Shallow or capped histories are marked partial. The landing view defaults to seven calendar days ending today. An explicit review checkpoint uses an exclusive timestamp in this browser and product. A 28-day view can include less history if the source only provides a week. Current branch work and pending reviews stay current. A proposed interpretation must cite an indexed revision with relevant changed source. The validator checks references. Only a reviewer can verify the actual user consequence.

For a dated snapshot, supply a `period` path on the project in the workspace configuration next to `proposal`. Both are operator-selected inputs. Never load these automatically from an unfamiliar target. [The demo configuration](../examples/demo.json) and [illustrated data](../examples/coast-period.json) show the shape.

| Field | Meaning |
| --- | --- |
| `project`, `revision` | Match the indexed product and commit exactly. |
| `asOf`, `since`, `utcOffset`, `partial`, `scope` | Timestamp, coverage start, minutes east of UTC at capture, missing history flag and explanation. Coverage defaults to partial. Use explicit time zones. |
| `records` | One record per revision with full Git `head`, ISO `time`, `files` and `subject`. Use `support` for maintenance. Supply a `deployment` ID only after verifying a matching production deployment. |
| `releases`, `pulls`, `drafts` | Declare checked release and open pull request coverage explicitly. Drafts include `title`, `goal`, `updated` and optional `number`. Missing telemetry leaves agent activity unknown. |
| `demo`, `work` | Only an explicitly fictional example accepts simulated work summaries. Example mode labels its activity and permits synthetic revision IDs. |

A publication receipt is supplied by the operator. Aviator does not authenticate it with a hosting service. An explicit snapshot can include private revision and deployment information. Review its contents before sharing. A default export excludes saved program state and the extended log. An explicitly supplied proposal can include cited revision IDs and the associated source paths.

A manual branch with no edits is only prepared. Once changes appear it represents work in progress, without making a claim about an agent process. An automatic run has its own status. Acceptance records a human review on a specific branch. A changed base, lost checkout or outdated proof calls for another look. Track the actual release separately. The path timeline replays discovery snapshots while current program decisions remain in force.
