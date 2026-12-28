# Aviator

Aviator is an open source, local workspace for leading product changes across a codebase. Start with what people are trying to do. Choose the goals to improve, define a program, give tasks to your coding agent and review the work against the outcome.

Product opens on a spatial map of familiar product areas. Each workflow has one home. Open an area for its changes, current work and review questions. Choose the journey count to see the paths that use these workflows, then follow a path across the product. The global toolbar also gives you direct access to all journeys, programs, history and search.

A local branch, an accepted review and a release have separate meanings. The local viewer follows tracked work. The [hosted case study](docs/product-history.md) reconstructs 18 selected Dub commits and lets you try seven fictional customer histories. [See the map's 30-second test and its limits](docs/area-test.md).

[Try the interactive demo](https://aviator-oss.vercel.app/) · [Read the experiment results](docs/experiments.md) · [See the decision log](DECISIONS.md)

## Try the example

Start with [Billing](https://aviator-oss.vercel.app/?area=billing). Open the green change note to see what a customer with an overdue invoice can do. Tap the date for source evidence and a simulated comparison. Scrub back to April 17, then move one checkpoint forward to watch Free trial appear. **Customers** follows fictional workspaces over time. **Programs** lets you compare five isolated sandbox experiments with their baselines and start a follow-up. On a phone, use the people and folder icons. Public commits show code changes. The simulator supplies all customer behavior.

The product picker also includes a florist that fills deliveries and pickups from a shared supply. Open **Inventory** and check the proposed reserve policy. Select **2 journeys** to see where the same stock decision affects both kinds of order. Choose **Stem supply** and **Open interface** to try it.

Drag to pan. Pinch, scroll or use the zoom controls to change scale. With the map focused, the arrow keys pan, plus and minus zoom, and zero fits the map. Open the central product node to edit area names and membership. In an area, select a workflow for screens and code. Use **Workspace → New program** to start with the current scope or **Programs → Select on map** to combine several areas. A shared workflow counts once.

Use Node.js 22 or newer, npm and Git. Run these commands from the Aviator checkout.

```sh
npm ci --ignore-scripts
npm start
```

Open [Aviator on this computer](http://127.0.0.1:4188). The Coast example follows a learner from discovering a word to remembering it. Open **Practice**, then **Recall**, and choose **Start program**. Include **Refresh a forgotten word** in scope. Try the objective “Help learners focus on words they missed.” Require a normal session to stay available when the learner has made no mistakes. Create a task and inspect the generated brief. To see the example product, start `node examples/coast/server.mjs` in a second terminal. Switch to **Reading list** and choose **Inspect paths** for the detailed action graph.

## Bring your own repository

The simplest option is to point Aviator at a local checkout.

```sh
node cli.mjs serve ../my-product
```

The built-in scan recognizes common screens and suggests possible workflows. For product areas and journeys, run the mapping pass with your existing coding agent as described below. You can also open the center of the map and choose **New area**, then use **Journeys → ＋ Journey** to connect workflows. A new checkout without a proposal may have only source evidence. Aviator keeps uncertain changes available for investigation.

## Review the week

The timeline at the bottom opens at the latest captured day. Drag its handle to move the end of the change window. Green marks show when a product change was recorded. Select the date on the right to jump back to the latest day. Work and decisions stay current while you scrub. The date on the left opens seven-day and 28-day windows. When available, **Mark reviewed** stores a checkpoint in this browser. Select a fixed window to scrub again. Open a change to see its revisions. The separate **Paths & history** control replays saved discovery scans.

Local scans check Git and tracked work about every four seconds. Interpretation runs on request. Repeat the map command after new product work to group changes into outcomes. Git alone cannot prove a production release. To include operator-verified publication evidence or a bounded snapshot, see the [period format](docs/model.md#evidence-for-a-period).

### One command with an installed agent

Use a trusted, clean Git checkout with at least one commit. The executable must accept a prompt on standard input, read the working directory and return a JSON object on standard output for mapping. Supply the literal arguments for your agent after `--`. For example, for a command supporting `exec -` use the following.

```sh
node cli.mjs serve ../my-product --interpret --agent /absolute/path/to/agent -- exec -
```

This explicitly runs the mapping pass once in a separate worktree. Review the proposed goals. Subsequent work requires a separate action. To reopen with the same agent without repeating interpretation, omit `--interpret`. To use an existing map without offering automatic dispatch, omit the agent arguments too. The agent inherits local permissions and may use its own network services and account. Worktrees separate changes and are not a security sandbox.

### Use a conversation or editor agent

```sh
node cli.mjs map-brief ../my-product -o /tmp/aviator-brief.md
```

Give the agent the brief and access to your product checkout. Save its JSON response outside the checkout. After inspecting it, run the following.

```sh
node cli.mjs map ../my-product --input /tmp/goals.json
node cli.mjs serve ../my-product --snapshots .aviator/scans
```

Aviator checks the project, revision, files and screen IDs before storing proposals. The next scan flags changed evidence. Use **Edit goal** to correct a proposal and pin the decision. The source scanner cannot validate the meaning of an agent's interpretation. [See the independent test results](docs/experiments.md).

## Lead a program

1. Open the menu and select **New program**. Name the improvement, set the outcome, choose one or more goals and write observable checks. Add tasks under that single objective. Optionally specify a decision to bring back for review.
2. Select **Prepare branch** to work with an editor agent or **Run agent** to use the preset. Both create a separate Git branch and checkout from the starting commit. Use `git worktree list` to find the checkout. Inspect the dispatched brief and keep the original checkout available.
3. Watch active and returned work. The local server checks for source and Git changes every four seconds. The visible viewer polls on the same interval. Only tasks started or tracked through Aviator have an agent identity. Other edits are source activity. Review a task's files, inspect the diff and connect a separately running preview.
4. Check the outcome independently. Record evidence, request changes or accept a clean reported revision. A requested revision carries forward the earlier review. Close the program after reviewing its tasks. Acceptance records your judgment. Merge and release through your normal process.

[Agent setup and CLI handoff](docs/agents.md) · [What the map remembers](docs/model.md) · [Design decisions](DECISIONS.md) · [How to evaluate changes](docs/experiments.md)

## Using the phone or a static export

A static page is an offline planning workspace. It saves drafts in that browser and can prepare briefs. Choose **Workspace → Plan & settings → Export plan** to move goals, open programs and queued prompts to a checkout at the same revision. Inspect the JSON first. Importing adds programs and updates matching goal definitions. It cannot start an agent or transfer approval.

```sh
node cli.mjs import ../my-product --input plan.json
node cli.mjs plan ../my-product
```

Local program records and proposals live under the Git common directory in `aviator/`. For non-Git examples they live under `~/.local/state/aviator/`. The complete local files can include sensitive briefs and evidence. A routine static export excludes these records. To include an explicitly reviewed set of proposed goals, pass `--proposal /tmp/goals.json` at the matching revision. Git worktrees remain for inspection. Close the local viewer with Ctrl+C.

## More ways to inspect a project

```sh
node cli.mjs serve ../first-app ../second-app
node cli.mjs scan ../first-app --out dist/inventory.json
node cli.mjs discover ../first-app --out dist/discovered.json
node cli.mjs serve --workspace examples/workspace.json --port 4188
node cli.mjs export --workspace examples/workspace.json --discovered --out dist/map.html
```

The local server binds to loopback. A failed refresh retains the last good map with a warning. `scan` emits JSON. `export` writes one offline HTML file. When a file viewer ignores JavaScript, a readable fallback remains available. Open the file in a browser to interact with it.

## Inspect an individual path

Choose **Inspect paths** or **Paths & history** when there are traced interactions. The detailed map supports the following views.

| View | What to look for |
| --- | --- |
| Product | States are dots. Arrows show actions. Blue traces a journey. Choose a dot to explore its connections, or use the action strip to distinguish steps that share endpoints. |
| Code | Inspect files behind the same action. Solid edges are local imports and dotted edges connect evidence cited together. |
| Custom | Drag states or use the arrow keys on a focused state. Pan the empty canvas or reset the camera with the percentage button. |
| Changes | Amber indicates possible impact. Uncommitted work stays separate from revision history. Select a patch to see the matching actions and journeys. |
| Sources | Inspect route entries, navigation and handler signals. GitHub links use the supplied repository and revision for clean files. |
| Open UI | Supply the origin of a separately running app. The entry route opens in a new tab. Confirm the build and recreate any required state. |

The inspector separates a reading of the code, recorded observations, interpretations and your intended behavior. Use the workspace menu to name or group a journey and export or import local preferences. Browsers can restrict persistence for files opened directly. Use the local server or export preferences to carry them forward.

## Test automatic discovery

Choose **Discovered** in the Reading list example and trace **Open book → Back to results**. The parent renders the book when there is a selection. The child invokes the callback that clears that selection. Open **Compare** to see the curated actions that cite the same lines. Notice what the scanner missed. It cannot infer the intent of a search or what an empty result means from that callback.

1. Run `discover` for an independent baseline. It ignores profiles, observations and replays. Zero connected paths is a valid result. The scanner recognizes Next.js App Router and Pages Router entries, then follows rendered components, local imports, event handlers, callbacks, state changes and conditional rendering. It also looks for URL history changes, confirmation actions, tab-specific downloads and reciprocal links.
2. Run `serve` or `export` with a profile to compare both maps. Use `--discovered` to open the inferred map first. A suggestion includes its reasoning, source lines and any matching test interactions. Matching a line in a test does not mean that test ran or passed. Different journeys can share a source line.
3. Choose **Keep** or **Dismiss** to record a decision in this browser. Tap the same choice to undo. A different source snapshot marks previous decisions for review. The curated profile stays unchanged. Rename or group a path in the workspace menu and record intent for an agent brief.

The scanner follows up to four levels of rendered components and considers up to 120 paths per project. It skips malformed modules and limits parsing to 14 million source characters. Dynamic routes, custom state frameworks, indirect imports, runtime permissions, failure states and effects beyond the traced calls can be missed. Conditional alternatives may be unreachable at runtime. Treat each path as a hypothesis to check in the interface.

Without a profile the detailed view uses discovered paths. If none qualify, it falls back to individual route and control leads from the source index. An installation without the parser can still open curated maps or basic leads. Install the locked dependency to run discovery or capture snapshots.

## Scrub through discovery history

```sh
node cli.mjs serve ../first-app --snapshots .aviator/scans --discovered
node cli.mjs export ../first-app --timeline .aviator/scans -o dist/history.html
node cli.mjs export --workspace projects.json --timeline history.json -o dist/map.html
```

Start the local server with `--snapshots`, then edit the target app. The scrubber appears in **Discovered** when there are at least two distinct scans. Drag the slider, use the arrow keys, or press Play to advance every two seconds. From the latest scan, Play starts again at the beginning. Choose **Latest** to return to the current map.

Select the change summary above the slider to inspect added, missing and revised paths, see route moves and jump to any saved scan. A green dot marks a newly detected state. The map remembers the selected journey and action when you cross a scan in which they are absent. The inspector uses the selected revision's source references. **Curated** takes you to the current profile. Reviews, observations and the UI preview stay on the current scan.

The slider gives each scan one stop regardless of elapsed time. A comparison describes what the scanner found since the preceding stop. It cannot establish the exact commit that introduced a change across a gap. A changed reference or source file alone is reported as an evidence change.

`--snapshots` writes one JSON record per distinct scan under a hashed project ID. The key includes the branch, revision, fingerprint of the indexed source, scanner version and parser version. Repeated scans of the same input leave the first capture intact. `--timeline` reads a capture directory or a JSON object with `format: 1` and a `frames` array of captured records. Use both flags to combine a saved baseline with local edits. The series includes up to 120 stops per project, including the current scan. Keep this material private.

Use the same project ID, source scope, scanner and parser across scans. The viewer reads the current branch and explicitly supplied records labeled `historical`. It uses Git commit dates for clean revisions, capture dates for local edits, and known parent links to order commits with equal timestamps. Older captures without import data show only the files cited in the action evidence.

State and path IDs use route or component identity and action structure, independent of line numbers. If a thin page wraps one imported component unique to that route, its paths can survive a URL change. A callback rename can keep its identity. Ambiguous siblings and structural edits can still change it. See [continuity](docs/continuity.md).

## Build a useful profile

For stable product meaning, copy [the example workspace](examples/workspace.json) and [journey profile](examples/catalog.json) to a private directory. Paths resolve from the workspace file. Use durable IDs so renames and moves preserve decisions.

| Record | Fields |
| --- | --- |
| Project | `id`, `name`, `root`, optional `profile`, `repo` in owner/name form, `preview` origin and `scope`. The local Git checkout supplies branch and revision. |
| State | Map a stable ID to a user-facing label in `states`. Optional `layout` maps the same ID to a normalized pair of coordinates. |
| Action | Each `steps` entry has `name`, `from`, `to` (or null), and `refs`. Add `reading`, `question`, `scenario` and an optional `interpretation`. |
| Evidence | A reference needs a relative `file` and a distinctive literal `find` or a 1-based `line`. Optional `role` names the source. Pin its `fingerprint` from a scan to flag later file changes. |
| Journey | Give each item in `journeys` an `id`, `name` and a continuous `path` of action IDs. Optional `focus` sets the initial action. `route` is the UI entry path. |
| Observation | Add an entry to the project's `observations` with `step`, full `revision`, `method` and `result`. An optional project `fingerprint` restricts it to the exact indexed files. |
| Replay | Optionally set `replay` to an array of commit IDs or objects with `head`, an optional reviewer `note` and a `check` with `url` and `result`. These replace recent history. |

For an offline source subset you can supply `revision` and `branch` manually. A replay object may point to a private `patchFile` containing `head`, `base`, `time` and a `files` array of objects with `file` and unified `patch`. Keep raw patches private. Classifications depend on patch content. Reviewer notes and check outcomes display separately.

## What the pilot can establish

- A source anchor can be exact, moved to one other file, revised since a pinned fingerprint, or missing. Matching uses the first occurrence within the target file. Check the linked lines before relying on an interpretation.
- Observations come from a supplied run. A new revision, local changes or questionable evidence keep earlier results visible as history. There is no automatic browser replay.
- The history reader examines the working tree and up to six recent non-merge changes with parents. The classifier uses lightweight signals for data rules, navigation, interaction, presentation and tests. It distinguishes a changed anchor from a shared file. These are review leads. A commit does not establish what shipped or who is working on it.
- The canvas focuses on up to nine states or files. The journey picker and inventory retain access to the rest. The viewer can store names, groups, positions and intent. Update paths and evidence in the profile.
- A brief can be edited, copied or saved as Markdown. Dispatch from a program task. Scanning alone never starts a target application or agent.

## Data boundary and development

Use trusted local checkouts and workspace files. Scans ignore symlinks, hidden directories, common build outputs and dependencies. Source files are limited to 600 KB each, 5,000 files and 80 MB in total. Large diffs or repositories may exceed the Git command limits. Indexing is local. A user-configured agent may send source to its own service. External links open only on request.

Keep exports private. They can include paths, controls, labels, revision IDs, qualitative findings and review notes. The generated map omits source bodies, anchor search strings and patch text. The repository contains a neutral example. Keep real project inputs and outputs outside it.

```sh
npm test
npm run replay
npm run build
npm run site
```

The site command builds the public historical case study, synthetic lab and earlier examples into `dist/public`. Serve just that folder over HTTP. See [Product history](docs/product-history.md) for capture, replay, limits and test results.

The tests exercise source indexing, model continuity, Git history, stale evidence, serialization, layouts and UI state using a small browser-interface harness. The harness does not cover visual rendering in a full browser.

- [Source inventory](src/source.mjs)
- [Component and handler tracing](src/trace.mjs)
- [Journey discovery and comparison](src/discover.mjs)
- [Snapshot capture and comparison](src/timeline.mjs)
- [Timeline controls](web/timeline.js)
- [History analysis](src/history.mjs)
- [Model and evidence](src/model.mjs)
- [Graph geometry](web/graph.js)
- [Viewer](web/app.js)

## License

[MIT](LICENSE) · Aviator contributors.
