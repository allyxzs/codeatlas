import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const data = (path) => readFileSync(path).toString("base64");
const js = (
  await build({
    entryPoints: ["web/app.ts"],
    bundle: true,
    minify: true,
    write: false,
    target: "es2022",
  })
).outputFiles[0].text;
const css = readFileSync("web/style.css", "utf8");
const logo = "data:image/webp;base64," + data("docs/media/logo.webp");
const font = data(
  "node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
);
const licenses = ["lucide", "@fontsource-variable/inter"]
  .map((pkg) => readFileSync("node_modules/" + pkg + "/LICENSE", "utf8"))
  .join("\n");
mkdirSync("dist", { recursive: true });
writeFileSync(
  "dist/viewer.html",
  `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>CodeAtlas</title><link rel="icon" href="${logo}">
<style>@font-face{font-family:Inter;src:url(data:font/woff2;base64,${font});font-weight:100 900;}${css}</style>
<body><script type="application/json" id="snapshot">__ATLAS_DATA__</script>
<script>${js}</script><!--${licenses.replaceAll("--", "—")}--></body></html>`,
);
