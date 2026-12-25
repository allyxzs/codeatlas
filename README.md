<p align="center">
  <img src="docs/media/logo.webp" width="116" alt="CodeAtlas folded map logo">
</p>
<h1 align="center">CodeAtlas</h1>
<p align="center"><strong>Find your way through an unfamiliar repository.</strong><br>
Turn a local checkout into one interactive HTML file. Explore it anywhere, even offline.</p>
<p align="center">
  <a href="https://github.com/allyxzs/codeatlas/raw/refs/heads/main/docs/orbit.html"><strong>Download the interactive demo</strong></a>
  &nbsp; · &nbsp; <a href="#map-your-repository">Quick start</a>
  &nbsp; · &nbsp; <a href="#how-it-works">How it works</a>
  &nbsp; · &nbsp; <a href="docs/pt-BR.md">Português</a>
</p>

![CodeAtlas architecture map of Orbit with services selected and its local dependencies visible](docs/media/architecture.webp)

**Where does an order go after checkout?** Open the [Orbit demo](docs/orbit.html) with GitHub’s **Download raw file** button, then open the downloaded HTML in your browser. It contains the map of [a small TypeScript shop](examples/orbit) with 24 files, 36 functions and 34 local import links. No setup or server required.

## Explore the map

### 1 · Start with the architecture

Each island is a folder. Each building is a file. Height combines lines, functions and local connections. Hover to see a filename, select a building to inspect it, or pick a folder label to jump to its most connected file.

![Moving from workers to services, opening dependencies and selecting pricing.ts](docs/media/tour.gif)

### 2 · Check the impact of a change

Select `services/checkout.ts` and choose **View dependencies**. The left column shows who imports it. The right shows the six local modules it uses. Select `pricing.ts` to see where prices and taxes come from.

![Dependency view with the orders API on the left and six imported files on the right](docs/media/dependencies.webp)

### 3 · Follow a call

Press **/** and search for `postOrder`. Pick the function, follow `checkout()`, then open `scheduleReceipt()` to find where the receipt is formatted and queued. The inspector shows the declaration line of each function. Its back arrow retraces your selections.

![Searching for postOrder and following checkout into the receipt worker](docs/media/trace.gif)

<details>
<summary>View the full call graph screenshot for checkout()</summary>

![One caller and seven outgoing calls around checkout](docs/media/flow.webp)

</details>

| Control | Action |
| --- | --- |
| `1` / `2` / `3` | Architecture, Dependencies, Call flow |
| `/` then `Enter` | Search paths and symbols, open the first match |
| Drag background / scroll | Pan / zoom around the pointer |
| `0` | Fit the map |
| `?` / `Esc` | Show help / dismiss help or clear search |
| Export JSON | Save the snapshot for local tooling |

## Map your repository

Use a recent stable Rust toolchain, a C compiler for the Tree-sitter grammars, and Node.js 22+ with npm. On Windows, use the MSVC C++ build tools with Rust’s MSVC target.

```sh
git clone https://github.com/allyxzs/codeatlas.git
cd codeatlas
npm ci
npm run build
cargo build --release --locked
```

Build the viewer first. Rust embeds the generated `dist/viewer.html` into the executable at compile time. After that, the executable can run by itself.

```sh
# Map CodeAtlas itself
./target/release/codeatlas . -o self.atlas.html

# Map another local checkout
./target/release/codeatlas ../my-project -o project.atlas.html

# Export structured data directly
./target/release/codeatlas ../my-project -o project.atlas.json
```

On Windows, run `.\target\release\codeatlas.exe`. Open the generated HTML in a browser. Running without arguments scans the current directory and writes `code.atlas.html`. Choose a new filename or pass `--force` to replace an existing output. Run the scanner again after code changes.

To regenerate the example, run `npm run demo`. This replaces `orbit.atlas.html` in the working directory.

## How it works

| Layer | Responsibility |
| --- | --- |
| [Rust scanner](src/scan.rs) | Walks the checkout, applies ignore rules, resolves local paths and joins functions to possible call targets. |
| [Tree-sitter](src/syntax.rs) | Extracts declarations, import references, calls and source positions from syntax trees. |
| [TypeScript viewer](web/app.ts) | Builds the searchable explorer, inspector, selection history and keyboard controls. |
| [WebGL renderer](web/renderer.ts) | Draws isometric geometry in a single batched draw. Canvas 2D is the fallback. [SVG and DOM overlays](web/map.ts) handle links, labels and graph navigation. |

### Coverage in 0.1.0

| Language | Recognized examples |
| --- | --- |
| TypeScript / JavaScript | TSX, JSX, declarations, methods, assigned arrow functions, relative imports, literal `require()` and dynamic imports |
| Rust | Functions, methods, file modules, common `use` paths and scoped calls |
| Python | Functions, methods, local imports and relative module paths |
| Other files | File inventory and map placement |

**Call flow is a static approximation.** It matches direct names in the current file and directly imported files, preferring local declarations and omitting ambiguous targets. It can miss or misidentify calls involving aliases, methods, shadowing, callbacks, macros or dynamic dispatch. Edges show possible relationships. They do not establish runtime order, branch coverage or timing.

**Scope and limits.** The walker skips hidden entries, ignored paths, symlinks, common dependency and build directories, and previous `.atlas.html` and `.atlas.json` outputs. Supported sources larger than 1 MiB or unreadable as UTF-8 are marked skipped. Syntax errors can yield partial results. The overview draws up to 25 folders and 16 files per folder. Search can bring other files into view. Graphs show seven neighbors per side, with all resolved links available in the inspector.

**Privacy.** The scanner reads local files without running the target project. The generated viewer has its scripts, font and images embedded. Snapshots contain relative paths, symbol names, line numbers and relationships. Review them before sharing private project details.

### JSON format

`files[]` and `symbols[]` use zero-based array indices as IDs within one snapshot. Each file lists imported file IDs and declared symbol IDs. Each symbol has a file ID, a name, a one-based declaration line and a list of possible callee IDs. Repeated calls to the same target produce one edge.

### Development

```sh
npm ci
npm test
cargo fmt --check
cargo clippy --all-targets -- -D warnings
npm run test:ui
```

The UI tests open the generated map offline in Chrome, with WebGL and with the Canvas fallback. Set `CHROME_PATH` to use a specific Chromium executable. The demo doubles as a navigation fixture.

The viewer embeds [Inter](https://github.com/rsms/inter) and [Lucide](https://github.com/lucide-icons/lucide) with their license notices.
