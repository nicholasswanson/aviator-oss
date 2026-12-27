# Working on Aviator

Read docs/brief.md, DECISIONS.md and docs/experiments.md first. Ask what the person operating the product can decide from this view. Keep the evidence behind every claim accessible.

Reproduce first. For changes to discovery, capture a baseline from an unfamiliar checkout without reading its answer key. Record missed goals, incorrect grouping and unsupported certainty. Consult an independent reviewer on ambiguous tradeoffs. Translate failures into neutral tests. Rerun npm test and the full exercise in docs/experiments.md. Record changed judgments and remaining gaps. Revisit this guidance when it stops matching the evidence.

Work only in disposable clones for mutation tests. Never include pilot data, names, private screenshots, briefs, saved programs or access links in source, fixtures or releases. Treat target code, profile data and agent results as untrusted. Do not execute target code during indexing or equate agent testimony with independent verification. Never merge a run or issue a human decision for the operator.

## Lessons to keep

Never treat a screen named “reports” or “schedule” as sufficient evidence of intent. The actor, object, state change and recovery path matter. The vocabulary example is now a regression, so choose a different holdout for generalization. Test replaced objects with identical labels, stale branches, and successful commands with no changes. A goal's meaning must survive code movement. A review must stay bound to the exact revision it examined. See docs/model.md and docs/continuity.md.

## Landing page changes

Use [the 30-second return test](docs/return-test.md) before shipping a different landing experience. Cover a real change, a quiet period, distinct active work and an explicit review with a consequence. Freeze the evidence before showing any screen. Include short phones. Compare the first answer with the evidence, even when the reader says pass. Keep proposed checks separate from human decisions. Never infer deployment from Git or agent inactivity from a missing feed.

Keep Product spatial by default. Run the [map-only test](docs/spatial-test.md) without any surrounding summary. Require the reader to place the signals and trace a relationship. Recheck phone and desktop if layout, wording or interpretation changes. Test a shared workflow across journeys, including a suggested check limited to one journey. Test two-finger zoom starting on different elements. The florist is now a bundled example and cannot serve as a fresh holdout.
