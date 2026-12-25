import { Renderer, type Point, type Island } from "./renderer";
import { Folder, ArrowRight, createElement } from "lucide";
export type Source = {
  path: string;
  language: string;
  status: string;
  lines: number;
  imports: number[];
  symbols: number[];
};
export type SymbolInfo = {
  name: string;
  file: number;
  line: number;
  calls: number[];
};
export type Snapshot = {
  name: string;
  files: Source[];
  symbols: SymbolInfo[];
  warnings: number;
};
export type Mode = "Architecture" | "Dependencies" | "Call flow";
export const esc = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export const basename = (s: string) => s.split("/").at(-1)!;
export const folder = (s: string) =>
  s.includes("/") ? s.slice(0, s.lastIndexOf("/")) : ".";
const palette = [
  "#ff8247",
  "#6d9eff",
  "#ad88ff",
  "#3ed6b0",
  "#ffbf53",
  "#eb75ae",
  "#4ad0f2",
  "#b3d371",
];
export const atlas: Snapshot = JSON.parse(
  document.getElementById("snapshot")!.textContent!,
);
export const { files, symbols } = atlas;
export const degree = (id: number) =>
  files[id].imports.length + incoming[id].length;
function reverse(list: number[][]) {
  const r = list.map(() => [] as number[]);
  list.forEach((out, i) => out.forEach((j) => r[j].push(i)));
  return r;
}
export const incoming = reverse(files.map((f) => f.imports));
export const callers = reverse(symbols.map((s) => s.calls));
export const ranked = files
  .map((_, i) => i)
  .sort(
    (a, b) =>
      degree(b) - degree(a) ||
      files[b].symbols.length - files[a].symbols.length,
  );
export const groups = new Map<string, number[]>();
for (const i of ranked) {
  const k = folder(files[i].path);
  if (!groups.has(k)) groups.set(k, []);
  groups.get(k)!.push(i);
}
const names = [...groups.keys()];
const colors = new Map(names.map((k, i) => [k, palette[i % palette.length]]));
export const color = (i: number) => colors.get(folder(files[i].path))!;
const icon = (glyph: typeof Folder) => createElement(glyph).outerHTML;
export const badge = (id: number) => {
  const l = files[id].language;
  const label: Record<string, string> = {
    TypeScript: "TS",
    JavaScript: "JS",
    Rust: "RS",
    Python: "PY",
    Other: "··",
  };
  return '<b class="badge ' + l + '">' + label[l] + "</b>";
};
function position(i: number, n: number): Point {
  if (n === 1) return [450, 345];
  if (n === 2)
    return [
      [295, 298],
      [605, 408],
    ][i] as Point;
  if (n === 3)
    return [
      [450, 222],
      [270, 460],
      [630, 460],
    ][i] as Point;
  if (n === 4)
    return [
      [300, 235],
      [600, 235],
      [300, 477],
      [600, 477],
    ][i] as Point;
  if (n === 5)
    return [
      [450, 353],
      [190, 201],
      [702, 186],
      [713, 505],
      [183, 509],
    ][i] as Point;
  const cols = Math.ceil(Math.sqrt(n));
  return [160 + (i % cols) * 305, 160 + Math.floor(i / cols) * 260];
}
function wire([x, y]: Point, [a, b]: Point, c: string, arc = false) {
  const mid = (a + x) / 2;
  const path = arc
    ? "M" +
      x +
      "," +
      y +
      " Q" +
      (mid + (b - y) * 0.17) +
      "," +
      ((y + b) / 2 - Math.abs(a - x) * 0.24) +
      " " +
      a +
      "," +
      b
    : "M" +
      x +
      "," +
      y +
      " C" +
      mid +
      "," +
      y +
      " " +
      mid +
      "," +
      b +
      " " +
      a +
      "," +
      b;
  return `<g stroke="${c}"><path d="${path}" stroke-width="6" opacity=".09"/><path d="${path}" stroke-width="1.7" opacity=".8"/><path d="${path}" class="signal"/></g>`;
}
export class MapView {
  private canvas = document.createElement("canvas");
  private renderer = new Renderer(this.canvas);
  private zoom = 1;
  private dx = 0;
  private dy = 0;
  private width = 900;
  private height = 680;
  constructor(
    private view: HTMLElement,
    private scene: HTMLElement,
    private display: HTMLElement,
  ) {
    let drag: number[] | undefined;
    view.addEventListener("pointerdown", (e) => {
      if ((e.target as Element).closest("button") || e.button !== 0) return;
      drag = [e.clientX - this.dx, e.clientY - this.dy];
      view.setPointerCapture(e.pointerId);
    });
    view.onpointermove = (e) => {
      if (drag) {
        this.dx = e.clientX - drag[0];
        this.dy = e.clientY - drag[1];
        this.transform();
      }
    };
    view.onlostpointercapture = () => (drag = undefined);
    view.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const rect = view.getBoundingClientRect();
        this.scale(
          Math.exp(-e.deltaY * 0.0015),
          e.clientX - rect.left - rect.width / 2,
          e.clientY - rect.top - rect.height / 2,
        );
      },
      { passive: false },
    );
    new ResizeObserver(() => this.transform()).observe(view);
  }
  get backend() {
    return this.renderer.backend;
  }
  scale(factor: number, x = 0, y = 0) {
    const next = Math.min(8, Math.max(0.35, this.zoom * factor));
    this.dx = x + ((this.dx - x) * next) / this.zoom;
    this.dy = y + ((this.dy - y) * next) / this.zoom;
    this.zoom = next;
    this.transform();
  }
  fit() {
    this.zoom = 1;
    this.dx = 0;
    this.dy = 0;
    this.transform();
  }
  private transform() {
    const fit = Math.min(
      this.view.clientWidth / this.width,
      (this.view.clientHeight -
        (matchMedia("(max-width:650px)").matches ? 168 : 114)) /
        this.height,
      1.45,
    );
    this.scene.style.transform = `translate(-50%,-50%) translate(${this.dx}px,${this.dy}px) scale(${Math.max(0.05, fit) * this.zoom})`;
    this.display.textContent = Math.round(this.zoom * 100) + "%";
  }
  draw(mode: Mode, id: number, sym: number) {
    this.width = 900;
    this.height = 680;
    const arch = mode === "Architecture";
    this.canvas.hidden = !arch;
    const [links, labels, summary] = arch
      ? this.city(id)
      : this.network(mode === "Call flow", id, sym);
    this.scene.style.width = this.width + "px";
    this.scene.style.height = this.height + "px";
    this.scene.innerHTML = `<svg class="wires" width="${this.width}" height="${this.height}" fill="none">${links}</svg>${labels}`;
    this.scene.append(this.canvas);
    this.transform();
    return summary;
  }
  private city(id: number): [string, string, string] {
    const selected = folder(files[id].path);
    const visible = names.slice(0, 25);
    if (!visible.includes(selected)) visible[24] = selected;
    const n = visible.length;
    if (n > 5) {
      const cols = Math.ceil(Math.sqrt(n));
      this.width = cols * 305 + 15;
      this.height = Math.ceil(n / cols) * 260 + 60;
    }
    const islands: Island[] = [];
    let labels = "",
      links = "",
      count = 0;
    const points = new Map(visible.map((k, i) => [k, position(i, n)]));
    if (matchMedia("(max-width:650px)").matches && n <= 5) {
      this.width = 560;
      this.height = n <= 2 ? 370 : n <= 4 ? 620 : 790;
      const compact: Point[] =
        n === 5
          ? [
              [280, 400],
              [139, 154],
              [421, 154],
              [421, 648],
              [139, 648],
            ]
          : n === 3
            ? [
                [280, 170],
                [140, 456],
                [420, 456],
              ]
            : n === 1
              ? [[280, 190]]
              : [
                  [140, 179],
                  [420, 179],
                  [140, 460],
                  [420, 460],
                ];
      visible.forEach((k, i) => points.set(k, compact[i]));
    }
    const seen = new Set<string>();
    for (const [k, [x, y]] of points) {
      const all = groups.get(k)!;
      const ids = all.slice(0, 16);
      if (k === selected && !ids.includes(id)) ids[15] = id;
      count += ids.length;
      const c = color(ids[0]);
      for (const file of all)
        for (const dep of files[file].imports) {
          const other = folder(files[dep].path),
            end = points.get(other);
          const key = JSON.stringify([k, other]);
          if (other === k || !end || seen.has(key)) continue;
          seen.add(key);
          links += wire([x, y - 6], end, c, true);
        }
      const side = Math.ceil(Math.sqrt(ids.length)),
        step = 97 / side,
        d = step * 0.81;
      const slots = Array.from({ length: side * side }, (_, idx) => {
        const a = (idx % side) - (side - 1) / 2,
          b = Math.floor(idx / side) - (side - 1) / 2;
        return { a, b, r: a * a + b * b + (a + b) * 0.24 };
      }).sort((a, b) => a.r - b.r);
      const towers = ids
        .map((file, i) => {
          const { a, b } = slots[i];
          const h =
            16 +
            Math.min(
              80,
              Math.round(
                5 * Math.sqrt(files[file].lines) +
                  degree(file) * 6 +
                  files[file].symbols.length * 4,
              ),
            );
          return {
            file,
            x: x + (a - b) * step,
            y: y + (a + b) * step * 0.49,
            h,
            size: d,
            selected: file === id,
          };
        })
        .sort((a, b) => a.y - b.y);
      for (const t of towers) {
        const f = files[t.file];
        labels += `<button class="building" data-id="${t.file}" aria-label="${esc(f.path)}" style="left:${t.x - d}px;top:${t.y - t.h - d * 0.49}px;width:${2 * d}px;height:${t.h + d}px;--c:${c}"><span>${esc(basename(f.path))}</span></button>`;
      }
      islands.push({ x, y, active: k === selected, color: c, towers });
      labels += `<button data-id="${all[0]}" title="${esc(k)}" class="district ${selected === k ? "active" : ""}" style="left:${x}px;top:${y + 87}px;--c:${c}">${icon(Folder)}<strong>${esc(k === "." ? atlas.name : basename(k))}</strong><small>${all.length}</small></button>`;
    }
    this.renderer.draw(islands, this.width, this.height);
    return [
      links,
      labels,
      count < files.length
        ? `Showing ${count} of ${files.length} files · select others in Explorer`
        : "Height reflects size and connections",
    ];
  }
  private network(
    flow: boolean,
    id: number,
    sym: number,
  ): [string, string, string] {
    const root = flow ? sym : id;
    if (root < 0)
      return [
        "",
        '<div class="empty">No function detected in this file.<br>Choose a function in Explorer.</div>',
        "Static call graph",
      ];
    const left = (flow ? callers : incoming)[root];
    const right = flow ? symbols[root].calls : files[id].imports;
    let links = "",
      labels = "";
    const card = (i: number, x: number, y: number, active = false) => {
      const fid = flow ? symbols[i].file : i;
      const f = files[fid];
      const name = flow ? symbols[i].name + "()" : basename(f.path);
      const sub = flow
        ? basename(f.path) + " · L" + symbols[i].line
        : folder(f.path);
      labels += `<button class="node ${active ? "active" : ""}" data-${flow ? "sym" : "id"}="${i}" style="left:${x}px;top:${y}px;--c:${color(fid)}" title="${esc(f.path + " · " + name)}">${flow ? "<i>f</i>" : badge(fid)}<span><strong>${esc(name)}</strong><small>${esc(sub)}</small></span></button>`;
    };
    card(root, 450, 340, true);
    for (const [list, first] of [
      [left, true],
      [right, false],
    ] as const) {
      const x = first ? 138 : 762;
      const title = flow
        ? first
          ? "Callers"
          : "Calls"
        : first
          ? "Imported by"
          : "Imports";
      labels += `<div class="heading" style="left:${x}px">${title} · ${list.length}</div>`;
      if (!list.length)
        labels += `<div class="heading" style="left:${x}px;top:335px">None resolved</div>`;
      list.slice(0, 7).forEach((item, index) => {
        const y = 340 + (index - (Math.min(7, list.length) - 1) / 2) * 84;
        const c = color(flow ? symbols[item].file : item);
        links += first
          ? wire([248, y], [340, 340], c)
          : wire([560, 340], [652, y], c);
        labels += `<span class="tip" style="color:${c};left:${first ? 327 : 639}px;top:${first ? 340 : y}px">${icon(ArrowRight)}</span>`;
        card(item, x, y);
      });
    }
    return [
      links,
      labels,
      Math.max(left.length, right.length) > 7
        ? "First 7 per side · all links in Inspector"
        : flow
          ? "Static calls · select a function to follow it"
          : "Local imports · select a file to follow it",
    ];
  }
}
