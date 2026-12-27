# Give a program task to a coding agent

Choose one task in a program. Describe the experience someone should have, the parts of the product in scope, and an observable check. A useful check might be “Return to a draft after closing the editor and confirm the previous answer is still there.” Agree on the check before starting work.

Run these commands from the Aviator checkout. Replace the sample repository path and task ID with the values for your program. Use a trusted Git repository with a committed starting point. Leave space for a second checkout next to it. Uncommitted edits in the original checkout stay there.

```sh
REPO=/absolute/path/to/product
TASK=task-a1b2c3d4
```

## Work in an editor or an external agent

```sh
node cli.mjs work "$REPO" --task "$TASK"
git -C "$REPO" worktree list
```

Open the new checkout on the printed `aviator/run-…` branch in your editor or agent. Give it the task brief, including the success check. Keep work on that branch. Run the checks in that checkout. Inspect and commit only the intended files there.

Report from the Aviator checkout using the **original repository** and task ID. Record what was actually tested and any conditions that remain untested. Replace the example evidence with your observations.

```sh
node cli.mjs report "$REPO" --task "$TASK" --evidence "Restored a draft on desktop. Phone layout still needs review."
```

Aviator locates the run independently and reads the Git delta. The report is a claim for the reviewer to check. A branch switch, a detached checkout, or history that no longer descends from the starting commit prevents verification.

## Run an installed command directly

Start a fresh task by choosing a trusted executable that accepts a noninteractive brief on standard input. Use the absolute path and place its literal arguments after `--`. Omit the separator if there are no arguments. For example, if your agent reads standard input with `exec -`, use the following.

```sh
AGENT=/absolute/path/to/agent
node cli.mjs work "$REPO" --task "$TASK" --agent "$AGENT" -- exec -
```

To make the same preset available for explicit dispatch from the local viewer, start the viewer with that command.

```sh
node cli.mjs serve "$REPO" --agent "$AGENT" -- exec -
```

The browser cannot pick an executable or add arguments. The bridge invokes the preset directly in the new checkout, sends the brief as plain text, closes standard input and discards standard output and error. Interactive login and permission prompts will not work here. Use the editor path for agents that need them. Never put credentials in a brief or command line.

The bridge samples the branch during a run. A successful exit with a file delta enters review. An empty result, timeout, nonzero exit or unverifiable checkout fails. The default time limit is 30 minutes. Cancellation requests termination of the process group on POSIX or the direct child on Windows. A detached helper can outlive its parent. The checkout remains available after failure or cancellation.

## Review the experience and the code

Use the checkout path and starting commit from the run. Check the complete change, including untracked files listed by status. Git diff omits their contents until staged.

```sh
TREE=/absolute/path/to/the/run
BASE=full-starting-commit-id
git -C "$TREE" status --short
git -C "$TREE" log --oneline "$BASE"..HEAD
git -C "$TREE" diff "$BASE" --
```

Try the program's success check yourself. Record the gaps or request another revision. Commit intended changes in the run checkout, report any updated evidence and review the exact clean revision before accepting. Aviator leaves merging, publishing, and eventual worktree cleanup to your normal Git workflow.

## Boundaries

- A worktree separates files and the Git index. The executable still has your local permissions, network access, inherited environment and access to shared Git history. Check the agent's own project instructions, tools, and approval settings. Use a sandbox or disposable clone for unfamiliar code. Only enable the preset for a local viewer you control.
- The bridge skips repository setup scripts and suppresses Git hooks, filters, fsmonitor and submodule recursion in its own Git operations. Agent commands have their own behavior. Large-file pointers and uninitialized submodules may require manual setup.
- The run records a pinned base, branch, head, changed relative paths and dirty state. A fingerprint uses the Git revisions and file metadata to notice ongoing edits. It can miss changes on filesystems with coarse timestamps. Commit the result for a stable review. Ignored files and changes inside submodules are outside the comparison.
- Exercise the bridge with `node --test tests/runner.test.mjs`. It creates temporary Git repositories and invokes Node as a fixture executable. It needs neither a hosted agent nor credentials.

## Recovering and inspecting

Aviator persists the brief and local run state. Handing a manual branch to an editor records an active handoff. You can stop tracking it or report changes after you commit. A launched process must finish or be cancelled by the process that owns it. Leave that server or terminal running. After a hard crash, check for surviving processes and worktrees before recovering. The current release has no process supervisor.

The local change viewer displays tracked changes to indexed files up to 64,000 characters. It flags a partial view. Open new files and examine untracked work in your own editor before deciding. Individual local source previews show at most 160 lines or 48,000 characters. Verify the preview URL points to the correct run before interpreting the result.

Use `node cli.mjs plan "$REPO"` to inspect the private program record. To request changes or record a review from the terminal use one of these commands after inspecting the correct branch.

```sh
node cli.mjs review "$REPO" --task "$TASK" --result revise --note "Preserve the replacement booking when an older link is opened."
node cli.mjs review "$REPO" --task "$TASK" --result accepted --note "Verified the smoke test against the current commit."
```

The two commands are alternatives. A review decision does not change the original branch. When a new attempt starts, the brief points to the prior committed revision and the written review. The new checkout starts from the current base. The assigned agent must bring forward any useful changes.
