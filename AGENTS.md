# Working on Aviator

Read docs/brief.md, DECISIONS.md and docs/experiments.md first. Ask what the person operating the product can decide from this view. Keep the evidence behind every claim accessible.

Reproduce first. For changes to discovery, capture a baseline from an unfamiliar checkout without reading its answer key. Record missed goals, incorrect grouping and unsupported certainty. Consult an independent reviewer on ambiguous tradeoffs. Translate failures into neutral tests. Rerun npm test and the full exercise in docs/experiments.md. Record changed judgments and remaining gaps. Revisit this guidance when it stops matching the evidence.

Work only in disposable clones for mutation tests. Never include pilot data, names, private screenshots, briefs, saved programs or access links in source, fixtures or releases. Treat target code, profile data and agent results as untrusted. Do not execute target code during indexing or equate agent testimony with independent verification. Never merge a run or issue a human decision for the operator.

## Lessons to keep

Never treat a screen named “reports” or “schedule” as sufficient evidence of intent. The actor, object, state change and recovery path matter. The vocabulary example is now a regression, so choose a different holdout for generalization. Test replaced objects with identical labels, stale branches, and successful commands with no changes. A goal's meaning must survive code movement. A review must stay bound to the exact revision it examined. See docs/model.md and docs/continuity.md.

## Landing page changes

Use the [product area test](docs/area-test.md). Freeze the questions and key before showing first viewports to independent readers. Preserve the 30-second clock separately for orientation and the zoom into an area. Keep the initial view free of explanatory notes. Require a recognizable map of product areas, correct places to look for work and a visible timeline. Verify free zoom by placing the pointer over empty space, a node, and a point inside an interface. The point must stay anchored through each level. For wheel navigation move the pointer to each desired child. Compare with explicit clicks down to the same revision and file. An interface belongs to its screen and source. Keep previews distinct from examples, and never attach a guessed screen to a backend edit. Check viewport-specific dates, work, consequences and the link to journeys. Keep development experiments out of the shipped map, programs and journey health. The earlier return tests record why the emphasis changed.

Test short and regular phones, desktop, shared workflows, a quiet period, an actual release and an active branch with an explicit decision. Try starting a program in one area and across areas, exporting edits, dragging the date, pinch zoom from two different elements and reopening the same area. Never infer publication from Git, operator approval from a suggestion or agent inactivity from a missing feed. Use a new product for each blind interpretation trial.

## Replaying product history

Use the [historical case study](docs/product-history.md) as a regression. Choose a new product for blind interpretation. Verify route inventories, a backend-only change, the cutoff for simulated customer events, and the separation of recorded agent tests from live work. When editing a scenario, test it at a prior date and the latest checkpoint, including a return to the earlier state. Check combined proposals for conflicts even after each branch passes. Keep actual private worktrees, customer histories and task logs out of published examples.

## Historical screens

Run the [screen history exercise](docs/recording.md) when changing capture or playback. Render the selected commit in isolation. Never recreate product markup or use a nearby build as evidence. Verify the same screen after a route group moves, two dates with an unchanged route and changed styles, a missing stylesheet, a removed route, and a return to the starting point. Check both layouts, image bytes, scope, camera position, program revision and source links. Keep provider fixtures explicit and preserve the barrier between indexing and execution.

## Automatic application discovery

Read [the blind-run results](docs/experiments.md#automatic-interface-discovery) before changing exploration. Freeze a new repository, inventory and observable states independently. Keep the answer key out of the tool. Score routes and concrete pages separately on both layouts. Verify a real imported-component change and a style-only change. Scrub there and back with a non-default state selected. Check unaffected visual signals and missing evidence. Never put credentials, real customer sessions, scraped app data or run archives in the source repository. Use a disposable environment for trusted application builds.
