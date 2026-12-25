import {
  createElement,
  Folder,
  FolderOpen,
  Search,
  ChevronDown,
  ChevronRight,
  Download,
  CircleHelp,
  Boxes,
  Workflow,
  Waypoints,
  PanelRight,
  PanelLeft,
  Minus,
  Plus,
  Scan,
  FileCode2,
  Braces,
  ArrowDownLeft,
  ArrowUpRight,
  GitFork,
  Box,
  Layers,
  ChevronsDownUp,
  ArrowLeft,
  Maximize,
  Minimize,
  X,
} from "lucide";
import {
  MapView,
  atlas,
  files,
  symbols,
  groups,
  color,
  badge,
  basename,
  folder,
  esc,
  ranked,
  incoming,
  callers,
  type Mode,
} from "./map";
const icon = (glyph: typeof Folder) => createElement(glyph).outerHTML;
const $ = (q: string) => document.querySelector<HTMLElement>(q)!;
const action = (name: string, glyph: typeof Folder, title: string) =>
  `<button data-act="${name}" aria-label="${title}" title="${title}">${icon(glyph)}</button>`;
const modes: Mode[] = ["Architecture", "Dependencies", "Call flow"];
const logo = document.querySelector<HTMLLinkElement>("link[rel=icon]")!.href;
document.title = atlas.name + " · CodeAtlas";
document.body.insertAdjacentHTML(
  "beforeend",
  `
<header><div class="brand"><img alt="" src="${logo}">CodeAtlas</div>
<div class="repo">${icon(Box)}<strong>${esc(atlas.name)}</strong><small>Local</small></div>
<div class="spacer"></div>
<div class="offline"><i></i>Offline map</div>
${action("help", CircleHelp, "Keyboard shortcuts and map guide")}
<button class="download" data-act="export">${icon(Download)}<span>Export JSON</span></button></header>
<main>
<aside id="explorer"><div class="cap">Explorer<div class="spacer"></div>${action("collapse", ChevronsDownUp, "Collapse or expand folders")}${action("left", PanelLeft, "Hide explorer")}</div>
<label>${icon(Search)}<input type="search" placeholder="Find file or function" aria-label="Find file or function"><kbd>/</kbd></label>
<section id="tree"></section><section id="languages"></section></aside>
<article>
<div id="view"><div id="scene"></div></div>
<div class="toolbar">${action("left", PanelLeft, "Show explorer")}
<nav>${modes.map((mode, i) => `<button data-mode="${i}">${icon([Boxes, Waypoints, Workflow][i])}${mode}</button>`).join("")}</nav>
${action("right", PanelRight, "Show inspector")}</div>
<div class="tools"><div class="controls">${action("minus", Minus, "Zoom out")}<button data-act="fit" id="zoom" title="Fit map">100%</button>${action("plus", Plus, "Zoom in")}${action("fit", Scan, "Fit map")}</div>
<span id="caption"></span><div class="controls">${action("wide", Maximize, "Toggle focus mode")}</div></div>
</article>
<aside id="inspector"><div class="cap">Inspector<div class="spacer"></div>${action("back", ArrowLeft, "Previous selection")}${action("right", PanelRight, "Hide inspector")}</div><section id="detail"></section></aside>
</main>
<footer>${icon(Layers)}${groups.size} folders <em></em>${icon(FileCode2)}${files.length} files <em></em>${icon(Braces)}${symbols.length} functions <em></em>${icon(GitFork)}${files.reduce((n, f) => n + f.imports.length, 0)} imports
<div class="spacer"></div><span id="status"></span></footer>
<dialog><div class="cap">Map guide<div class="spacer"></div>${action("close", X, "Close dialog")}</div>
<h2>Explore ${esc(atlas.name)}</h2>
<p>Each island represents a folder. Select a building to inspect a file. Taller buildings have more lines, functions or connections. Paths link folders with local imports.</p>
<p>Follow a file’s dependencies or select a function to step through its possible calls. This is static analysis. Dynamic targets, aliases and external packages may be missing.</p>
<p>Large maps show up to 25 folders and 16 files per folder. Search the full inventory to bring any file into view.</p>
<p>Drag the background to pan. Scroll to zoom.</p>
<p><kbd>/</kbd> Search &nbsp; <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> Views &nbsp; <kbd>0</kbd> Fit &nbsp; <kbd>Esc</kbd> Close</p>
<p>${atlas.warnings} scan warnings. Partial or skipped sources are marked in Inspector.</p></dialog>`,
);
const map = new MapView($("#view"), $("#scene"), $("#zoom"));
const search = $("input") as HTMLInputElement;
const dialog = $("dialog") as HTMLDialogElement;
const order = [...groups.keys()].sort();
let mode: Mode = "Architecture",
  file = ranked[0],
  sym = files[file]?.symbols[0] ?? -1;
const history: [Mode, number, number][] = [];
const expanded = new Set<number>();
if (files.length) expanded.add(order.indexOf(folder(files[file].path)));
const small = matchMedia("(max-width: 960px)");
function layout() {
  document.body.classList.toggle("no-left", small.matches);
  document.body.classList.toggle("no-right", small.matches);
}
small.onchange = layout;
matchMedia("(max-width:650px)").onchange = () => {
  map.fit();
  render();
};
layout();
$("#status").innerHTML =
  (atlas.warnings ? atlas.warnings + " warnings · " : "") +
  "Tree-sitter &nbsp; / &nbsp; " +
  map.backend;
const languages = new Map<string, number>();
files.forEach((f) =>
  languages.set(f.language, 1 + (languages.get(f.language) ?? 0)),
);
const bars = [...languages.entries()].sort((a, b) => b[1] - a[1]);
$("#languages").innerHTML =
  '<div class="section">Languages</div><div class="bar">' +
  bars
    .map(
      ([l, n]) =>
        `<i class="${l}" style="width:${(100 * n) / files.length}%"></i>`,
    )
    .join("") +
  "</div>" +
  bars
    .map(
      ([l, n]) =>
        `<div class="lang"><i class="${l}"></i>${l}<div class="spacer"></div>${+((100 * n) / files.length).toFixed(1)}%</div>`,
    )
    .join("");
const fileRow = (id: number, tree = false) =>
  `<button data-id="${id}" class="item ${tree && id === file ? "selected" : ""}" title="${esc(files[id].path)}">${badge(id)}<span>${esc(tree ? basename(files[id].path) : files[id].path)}</span></button>`;
const symbolRow = (id: number) =>
  `<button data-sym="${id}" title="${esc(files[symbols[id].file].path)}" class="item ${mode === "Call flow" && sym === id ? "selected" : ""}"><i>f</i><span>${esc(symbols[id].name)}()</span><small>L${symbols[id].line}</small></button>`;
function tree() {
  const q = search.value.trim().toLowerCase();
  if (q) {
    const hits = files.flatMap((f, i) =>
      f.path.toLowerCase().includes(q) ? [fileRow(i)] : [],
    );
    const matches = symbols.flatMap((s, i) =>
      s.name.toLowerCase().includes(q) ? [symbolRow(i)] : [],
    );
    $("#tree").innerHTML =
      [...hits, ...matches].slice(0, 150).join("") || "<p>No matches</p>";
    if (hits.length + matches.length > 150)
      $("#tree").insertAdjacentHTML(
        "beforeend",
        "<p>First 150 results. Refine your search.</p>",
      );
    return;
  }
  $("#tree").innerHTML = order
    .map((k, i) => {
      const ids = groups.get(k)!,
        open = expanded.has(i);
      return (
        `<button class="group" data-folder="${i}" aria-expanded="${open}" title="${esc(k)}">${icon(open ? ChevronDown : ChevronRight)}<span style="color:${color(ids[0])}">${icon(open ? FolderOpen : Folder)}</span><strong>${esc(k === "." ? "(root)" : k)}</strong><small>${ids.length}</small></button>` +
        (open
          ? '<div class="children">' +
            [...ids]
              .sort((a, b) => a - b)
              .map((id) => fileRow(id, true))
              .join("") +
            "</div>"
          : "")
      );
    })
    .join("");
}
function detail() {
  const f = files[file],
    s = symbols[sym],
    flow = mode === "Call flow" && s;
  const rows = (
    title: string,
    glyph: typeof Folder,
    ids: number[],
    fn: (id: number) => string,
  ) =>
    `<div class="section">${icon(glyph)}${title}<small>${ids.length}</small></div>${ids.map((x) => fn(x)).join("") || '<p class="muted">None resolved</p>'}`;
  $("#detail").innerHTML =
    `<div class="intro"><div class="title">${badge(file)}<strong>${esc(basename(f.path))}</strong></div><div class="path">${esc(f.path)}</div>
 <div class="meta"><i class="${f.language}"></i>${f.language} <em></em> ${f.status === "inventory" ? "Inventory only" : f.status === "skipped" ? "Skipped" : f.lines + " lines" + (f.status === "partial" ? " · partial" : "")}</div>
 <button class="primary" data-mode="${mode === "Dependencies" ? "0" : "1"}">${icon(mode === "Dependencies" ? Boxes : Waypoints)}${mode === "Dependencies" ? "Show architecture" : "View dependencies"}${icon(ArrowUpRight)}</button></div>` +
    rows("Functions", Braces, f.symbols, symbolRow) +
    (flow
      ? rows("Calls", ArrowUpRight, s.calls, symbolRow) +
        rows("Called by", ArrowDownLeft, callers[sym], symbolRow)
      : rows("Imports", ArrowUpRight, f.imports, fileRow) +
        rows("Imported by", ArrowDownLeft, incoming[file], fileRow));
}
function render() {
  $("button[data-act=back]").toggleAttribute("disabled", !history.length);
  document
    .querySelectorAll("nav button")
    .forEach((b, i) =>
      b.setAttribute("aria-pressed", String(mode === modes[i])),
    );
  if (!files.length) {
    $("#view").innerHTML =
      '<div class="empty">No files found in this directory.</div>';
    return;
  }
  tree();
  detail();
  $("#caption").textContent = map.draw(mode, file, sym);
}
function choose(next: Mode, id: number, sid: number, record = true) {
  if (!files.length) return;
  if (record && (next !== mode || id !== file || sid !== sym))
    history.push([mode, file, sym]);
  if (next !== mode || search.value) map.fit();
  mode = next;
  file = id;
  sym = sid;
  expanded.add(order.indexOf(folder(files[file].path)));
  search.value = "";
  search.blur();
  render();
  $("#detail").scrollTop = 0;
  $("#tree .selected")?.scrollIntoView({ block: "nearest" });
}
function toggle(side: "left" | "right") {
  if (small.matches)
    document.body.classList.add(side === "left" ? "no-right" : "no-left");
  document.body.classList.toggle("no-" + side);
}
function act(a: string) {
  switch (a) {
    case "collapse":
      if (expanded.size) expanded.clear();
      else order.forEach((_, i) => expanded.add(i));
      tree();
      break;
    case "left":
    case "right":
      toggle(a);
      break;
    case "wide": {
      const wide = document.body.matches(".no-left.no-right");
      document.body.classList.toggle("no-left", !wide || small.matches);
      document.body.classList.toggle("no-right", !wide);
      $("button[data-act=wide]").innerHTML = icon(wide ? Maximize : Minimize);
      break;
    }
    case "export": {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob([JSON.stringify(atlas, null, 2)], {
          type: "application/json",
        }),
      );
      link.download = atlas.name + ".atlas.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
      break;
    }
    case "help":
      dialog.showModal();
      break;
    case "close":
      dialog.close();
      break;
    case "back": {
      const prev = history.pop();
      if (prev) choose(...prev, false);
      break;
    }
    case "fit":
      map.fit();
      break;
    case "minus":
      map.scale(0.8);
      break;
    case "plus":
      map.scale(1.25);
      break;
  }
}
document.addEventListener("click", (e) => {
  const b = (e.target as Element).closest("button");
  if (!b) return;
  const { act: a, folder: k, mode: m, id, sym: s } = b.dataset;
  if (a) act(a);
  if (k !== undefined) {
    if (expanded.has(+k)) expanded.delete(+k);
    else expanded.add(+k);
    tree();
  }
  if (m !== undefined) choose(modes[+m], file, sym);
  if (id !== undefined) choose(mode, +id, files[+id].symbols[0] ?? -1);
  if (s !== undefined) choose("Call flow", symbols[+s].file, +s);
  if (
    small.matches &&
    (id !== undefined || s !== undefined || m !== undefined)
  ) {
    document.body.classList.add("no-left", "no-right");
    if (b.classList.contains("building") || b.classList.contains("district"))
      toggle("right");
  }
});
search.oninput = tree;
document.addEventListener("keydown", (e) => {
  if (dialog.open || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key === "Escape") {
    search.value = "";
    search.blur();
    tree();
    if (small.matches) layout();
    return;
  }
  if (e.target === search) {
    if (e.key === "Enter") $("#tree button")?.click();
    return;
  }
  if (e.key === "/") {
    e.preventDefault();
    document.body.classList.remove("no-left");
    if (small.matches) document.body.classList.add("no-right");
    search.focus();
  }
  if (["1", "2", "3"].includes(e.key)) choose(modes[+e.key - 1], file, sym);
  if (e.key === "0") map.fit();
  if (e.key === "?") dialog.showModal();
});
render();
