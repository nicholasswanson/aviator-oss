# Recording the interface at a Git revision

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
