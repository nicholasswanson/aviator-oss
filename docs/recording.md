# Recording the interface at a Git revision

## Explore a trusted web project

Run the [quick start](../README.md#automatically-record-a-checkout) from the Aviator checkout. Keep the output outside the project and open it privately. A scan or ordinary export never builds the target app. The separate `explore` command requires `--trust`. In watch mode that trust also applies to each new commit. Stop watching before checking out untrusted code.

- **One build.** Omit `--watch` for the current committed revision. Repeat with the same checkout and output folder to append its new HEAD. A repeat at an already archived HEAD verifies the image digests and regenerates the map. Use a fresh directory to recapture the same commit.
- **History.** Use `--limit 3` to build up to three first-parent checkpoints. The default is the newest one. A poll may coalesce rapid commits. A change of branch that drops the previous checkpoint requires a new directory. Stop at 100 checkpoints per archive. Commit times must be nondecreasing.
- **Live view.** The local server listens on 127.0.0.1. Pass `--port 4188` to choose a port. It serves the map, latest revision and digest-named PNGs only. Reload happens after a completed build. The offline file needs a manual reload. Uncommitted edits do not appear.
- **Project choice.** Aviator looks for a self-contained package with Next.js or a Vite package and an HTML entry. It prints candidates. It selects a shallow entry, preferring Vite for equal-depth choices. Use `--app apps/web` to pick another package. It cannot install every workspace graph.
- **Build boundary.** A fresh directory contains regular Git blobs for that package. Symlinks, local edits, npm config and environment files other than .env.example stay out. npm installs with lifecycle scripts disabled. npm lockfiles use ci. Other installs resolve with npm, so older dependencies may differ. The build can execute arbitrary code, read host files and use the network. A temporary directory, a restricted child environment and browser routing are insufficient isolation. Use a disposable runner with controlled egress, trusted revisions and no secrets. No production account, session or production service is needed for the included experiments.
- **Discovery.** Read Next page paths, prerender entries, React Router route objects, JSX routes, lazy imports and some literal configuration references. Match same-origin links to templates. Probe a declared fallback separately. A dynamic route without a concrete example stays unresolved. Link expansion stops when the queue reaches 100. The initial route and prerender inventory is separate. Page-one aliases collapse only when both images match.
- **Observed states.** Open a limited set of visible controls on a representative URL per template. Capture menus, search, validation and edit surfaces when the rendered state changes. Browser requests are restricted to local reads. A detected local mock worker and explicit mock settings can enable a synthetic session and form submissions in that mock app. A fixed browser date keeps sample record times comparable. This is a heuristic for reviewed fixtures, with no guarantee a service worker or server will avoid external effects. Screens containing real customer data should never be published.
- **Review.** The state picker includes other observed instances of a dynamic route. If a selection is unavailable, choose another state or scrub back. A missing capture stays empty. `reports/<commit>.json` records routes, their source paths and blobs, actual URLs, layout, state, image and content digests, alias and gap reasons, clipping flags and hydration warnings. A browser observation is a scrollable still image. An inferred area is a starting point for review. Neither demonstrates a release or customer behavior.
- **Comparison.** Compare the same state or concrete URL at consecutive commits. A single guarded sample record may have a regenerated identifier, so match its template and state when there is only one instance. Keep every image. When the text digest and dimensions match, ignore faint raster differences only when every channel changes by at most 48 out of 255 and the sum of squared per-pixel peak differences is less than 255². A tiny styling edit can fall below this threshold. When animated charts or videos never settle and text is unchanged, mark the comparison unavailable. Larger nondeterministic differences can still appear. An unsupported or failed build leaves the prior archive in place.

For server-side authentication, unsupported routers, shared workspace dependencies, feature flags, remote assets or a missing database, start with the recorded gaps. A project-level renderer can provide a controlled environment when automatic discovery is insufficient.

## Static and adapter-based capture

Open [Plan on January 15](https://aviator-oss.vercel.app/?workflow=upgrade&screen=plan&at=2026-01-15) and drag through April 23 and July 23. Watch the plan names, trial action and plan comparison change. Open the date for a list of visual changes or open **Search → Recorded screens** for other examples. On a tall page, **Scroll screen** lets you move inside the recording. **Back to map** returns wheel and drag input to the canvas.

Aviator renders the route from each selected revision in a fresh Chromium context. The viewer displays a still image at the corresponding point on the map. A capture records one viewport and one initial state. The date identifies the Git commit. Whether a real customer saw that state depends on deployment, flags, account data and device.

## Record a static site

Use a clean disposable environment with no credentials or private data. Only run a trusted application. Recording executes the site's browser code. The ordinary scan and the hosted viewer do not run that code. The capture pass blocks outside requests by default. Browser interception alone cannot isolate hostile code.

With a copy of Aviator and Node.js 22 or later, run the following from the Aviator directory.

```sh
npm ci --ignore-scripts
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node cli.mjs record-ui /path/to/site --limit 18 --out ../history-demo
```

Open the generated `index.html` with its sibling `screens` directory in place. The output directory must be new. If using an existing Chromium installation, set `AVIATOR_CHROMIUM` to its executable path. Run again against a newer checkout to produce an updated history. This command reads local Git history and never publishes, fetches a remote or watches a deployment.

- With no input catalog, the command walks the last 2–100 first-parent commits and discovers regular HTML pages. It shows a simple product area for browsing screens. It reads committed files directly, including styles, scripts and images. Uncommitted edits, symlinks, dotfiles and common build directories are excluded.
- The default renderer uses a fixed clock, a local origin with intercepted requests, and no login state. Pages that depend on a server, third-party assets, redirects or a framework build need a renderer. Missing required resources and browser errors produce gaps. Check for loading and error states before sharing.
- The recorder emits the map, a checkpoint file, a screen manifest and content-addressed images. They can contain sensitive text, commit subjects and internal paths. Review everything before moving an export outside its original environment. Each new run records a new set of revisions.
- For a reviewed product map, use `--input history.json` with an [edition catalog](product-history.md). Each recorded screen must have a matching committed route file in that checkout. A catalog can name selected revisions, workflows and journeys. The standalone site generator uses the checked-in public catalog and verified captures.

## Apps with a build, authentication or data

A repo often includes the interface and omits the services that give it state. Set up a renderer once for the app in an isolated runner. Prefer a working build with deterministic data. Reuse an existing preview or component harness when available. Keep the original route, controls and styling. Supply a stable account or fixture state and wait for real controls to appear. Never import a production session into the recorder.

```sh
node cli.mjs record-ui /path/to/app --input /path/to/history.json \
  --adapter /path/to/trusted-renderer.mjs --out ../app-history
```

The adapter is an explicitly supplied Node module. It executes with the privileges of the runner. Aviator never discovers one in the target repo. Without a catalog, adapter mode also discovers files named `page.tsx` and `page.jsx`. Use a catalog for a framework-specific route root.

Export an async `prepare({repository,head,tree,read,frame,pages})` function. The tree maps allowed paths to blob IDs and `read(path)` returns the bytes at that commit. Prepare the revision once and return an object with the following fields.

| Field | Purpose |
| --- | --- |
| `kind` | Use `app` for a running app and `component` for an isolated component. |
| `fixture` | Set to true for seeded data, stand-in providers or a synthetic account. |
| `include(page)` | Optional predicate selecting supported routes. |
| `request(route,page)` | Optional Playwright request handler. Without one, requests are blocked. Restrict requests to the isolated build and its fixtures. |
| `mount(tab,page,mode)` | Load the actual page and wait for an expected rendered state. Throw on a sign-in redirect, loading screen or incorrect build. The page includes its file, route, Git blob and commit. Mode is `desktop` or `phone`. |
| `close()` | Optional cleanup for processes and temporary exports. |

## How comparison works

Each checkpoint is rendered independently at 1080 × 600 and 390 × 520. Full-page capture can extend below those viewports. A matching route file alone cannot tell you whether the screen changed. Imported components, styles and shared copy can change while that file stays identical. Recording repeats the render before deduplicating the image bytes.

The site builder verifies the project, repository, commit, route, source file, Git blob, dimensions in the manifest and image digest. At screen depth the green dots compare successive image files in the current layout. At other depths they retain their product or source scope. A gray dot can mean the image stayed the same or that a comparison was unavailable. Hover or select a point for its status. A gap resets the comparison. A changed image is evidence of a rendered difference. It does not establish a release, cause, quality improvement or conversion impact. Fonts, animations, nondeterministic content and different browser versions can also change pixels.

## Reproduce the Dub study

Use a local clone containing all [18 commits](../examples/history/dub.json). From the root of Aviator, run these commands in an isolated environment.

```sh
cd examples/history/render
npm ci --ignore-scripts
npx playwright-core install chromium
node record.mjs /path/to/dub /path/to/new-captures
```

The [Dub adapter](../examples/history/render/dub.mjs) bundles the original React route components, shared UI and styles from each revision. It supplies synthetic auth, workspace, folder, billing and trial inputs. It replaces selected framework services, inactive overlays, animation wrappers and helpers. The complete navigation shell and backend are absent. The example covers registration, sign-in, forgot password, reset password, folders and onboarding plan selection. Additional routes need a supported state and a readiness check. Some other pages in the map are redirects, integrations or server-only changes. Those pages have no invented substitute.

The 216 captures produced 40 unique WebP files. The [manifest](../examples/history/screens/index.json) records each route and revision before image reuse. To refresh the hosted example, review a new recording, replace the public screen directory with it, then run `npm test` and `npm run site` from the root. Review changed checkpoints before updating regression expectations. The browser version and font rasterization can affect the resulting hashes.

The Dub interface belongs to Dub Technologies, Inc. See [Dub source and licensing](https://github.com/dubinc/dub.link) and the specific commits in the manifest. The study excludes enterprise-only routes. The example does not redistribute the upstream source tree or include real customer data.
