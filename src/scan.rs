use crate::syntax::{self, Unit};
use ignore::WalkBuilder;
use serde::Serialize;
use std::{
    collections::{BTreeSet, HashMap},
    fs,
    path::Path,
};
use tree_sitter::Parser;

#[derive(Serialize, Default)]
pub struct Atlas {
    name: String,
    pub files: Vec<File>,
    pub symbols: Vec<Symbol>,
    pub warnings: usize,
}
#[derive(Serialize, Default)]
pub struct File {
    path: String,
    language: &'static str,
    lines: usize,
    imports: Vec<usize>,
    symbols: Vec<usize>,
    status: &'static str,
}
#[derive(Serialize)]
pub struct Symbol {
    file: usize,
    name: String,
    line: usize,
    calls: Vec<usize>,
}

fn join(base: &str, s: &str) -> String {
    let mut parts = Vec::new();
    for p in base.split('/').chain(s.split('/')) {
        match p {
            "" | "." => (),
            ".." => {
                if parts.pop().is_none() {
                    return String::new();
                }
            }
            _ => parts.push(p),
        }
    }
    parts.join("/")
}
fn resolve(file: &File, s: &str, paths: &HashMap<&str, usize>) -> Option<usize> {
    let dir = file.path.rsplit_once('/').map_or("", |p| p.0);
    let find = |base: &str, suffixes: &[&str]| {
        suffixes
            .iter()
            .find_map(|s| paths.get(format!("{base}{s}").as_str()).copied())
    };
    match file.language {
        "Python" => {
            let dots = s.len() - s.trim_start_matches('.').len();
            let tail = s[dots..].replace('.', "/");
            let key = if dots > 0 {
                join(dir, &format!("{}{tail}", "../".repeat(dots - 1)))
            } else {
                tail
            };
            find(&key, &[".py", "/__init__.py"])
                .or_else(|| find(&format!("src/{key}"), &[".py", "/__init__.py"]))
        }
        "Rust" => {
            let mut base = dir.to_owned();
            let mut parts = s.split("::").collect::<Vec<_>>();
            if s.starts_with("crate::") {
                parts.remove(0);
                base = if paths.contains_key("src/lib.rs") || paths.contains_key("src/main.rs") {
                    "src".into()
                } else {
                    String::new()
                }
            } else if s.starts_with("self::") {
                parts.remove(0);
            } else if s.starts_with("super::") {
                parts.remove(0);
                base = join(dir, "..");
            }
            while !parts.is_empty() {
                if let Some(id) = find(&join(&base, &parts.join("/")), &[".rs", "/mod.rs"]) {
                    return Some(id);
                }
                parts.pop();
            }
            None
        }
        _ if s.starts_with("./") || s.starts_with("../") => {
            let path = join(dir, s);
            let suffixes = [
                "",
                ".ts",
                ".tsx",
                ".js",
                ".jsx",
                ".mjs",
                ".cjs",
                ".mts",
                ".cts",
                "/index.ts",
                "/index.tsx",
                "/index.js",
                "/index.jsx",
            ];
            find(&path, &suffixes).or_else(|| {
                path.strip_suffix(".js")
                    .and_then(|p| find(p, &[".ts", ".tsx"]))
            })
        }
        _ => None,
    }
}

pub fn analyze(root: &Path, output: Option<&Path>) -> Result<Atlas, Box<dyn std::error::Error>> {
    let mut atlas = Atlas {
        name: root
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .into(),
        ..Atlas::default()
    };
    let mut units = Vec::new();
    let mut parser = Parser::new();
    let walker = WalkBuilder::new(root)
        .require_git(false)
        .git_global(false)
        .sort_by_file_path(|a, b| a.cmp(b))
        .filter_entry(|e| {
            e.depth() == 0
                || !matches!(
                    e.file_name().to_str(),
                    Some("node_modules" | "target" | "dist" | "vendor" | "__pycache__" | "build")
                )
        })
        .build();
    for result in walker {
        let Ok(entry) = result else {
            atlas.warnings += 1;
            continue;
        };
        let p = entry.path();
        if !entry.file_type().is_some_and(|t| t.is_file()) || Some(p) == output {
            continue;
        }
        let path = p
            .strip_prefix(root)?
            .to_string_lossy()
            .replace(std::path::MAIN_SEPARATOR, "/");
        if path.ends_with(".atlas.html") || path.ends_with(".atlas.json") {
            continue;
        }
        let mut file = File {
            path,
            language: "Other",
            status: "inventory",
            ..File::default()
        };
        let mut unit = Unit::default();
        if let Some((lang, language)) =
            syntax::grammar(p.extension().and_then(|s| s.to_str()).unwrap_or(""))
        {
            file.language = lang;
            parser.set_language(&language)?;
            file.status = "skipped";
            if let Ok(src) = fs::metadata(p).and_then(|m| {
                if m.len() <= 1_048_576 {
                    fs::read_to_string(p)
                } else {
                    Err(std::io::ErrorKind::FileTooLarge.into())
                }
            }) {
                file.lines = src.lines().count();
                if let Some(parsed) = syntax::parse(&mut parser, &src, lang) {
                    unit = parsed;
                    file.status = if unit.partial { "partial" } else { "parsed" };
                }
            }
            if file.status != "parsed" {
                atlas.warnings += 1
            }
        }
        for f in &unit.functions {
            file.symbols.push(atlas.symbols.len());
            atlas.symbols.push(Symbol {
                file: atlas.files.len(),
                name: f.name.clone(),
                line: f.line,
                calls: vec![],
            });
        }
        atlas.files.push(file);
        units.push(unit);
    }
    let paths = atlas
        .files
        .iter()
        .enumerate()
        .map(|(i, f)| (f.path.as_str(), i))
        .collect::<HashMap<_, _>>();
    let links = units
        .iter()
        .enumerate()
        .map(|(id, u)| {
            u.imports
                .iter()
                .filter_map(|s| resolve(&atlas.files[id], s, &paths))
                .filter(|&k| k != id)
                .collect::<BTreeSet<_>>()
        })
        .collect::<Vec<_>>();
    for (id, imports) in links.into_iter().enumerate() {
        atlas.files[id].imports = imports.into_iter().collect();
        // A local declaration wins. Ambiguous imported names are left unresolved.
        let mut names = HashMap::<String, Option<usize>>::new();
        for &dep in &atlas.files[id].imports {
            for &sym in &atlas.files[dep].symbols {
                names
                    .entry(atlas.symbols[sym].name.clone())
                    .and_modify(|v| *v = None)
                    .or_insert(Some(sym));
            }
        }
        let mut locals = HashMap::new();
        for &sym in &atlas.files[id].symbols {
            locals
                .entry(atlas.symbols[sym].name.clone())
                .and_modify(|v| *v = None)
                .or_insert(Some(sym));
        }
        names.extend(locals);
        for (&sym, f) in atlas.files[id].symbols.iter().zip(&units[id].functions) {
            let mut seen = BTreeSet::new();
            atlas.symbols[sym].calls = f
                .calls
                .iter()
                .filter_map(|s| names.get(s).copied().flatten())
                .filter(|v| seen.insert(*v))
                .collect();
        }
    }
    Ok(atlas)
}
