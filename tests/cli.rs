use serde_json::Value;
use std::{
    fs,
    path::PathBuf,
    process::Command,
    sync::atomic::{AtomicUsize, Ordering},
};

static NEXT: AtomicUsize = AtomicUsize::new(0);
struct Project(PathBuf);
impl Project {
    fn new(entries: &[(&str, &str)]) -> Self {
        let root = std::env::temp_dir().join(format!(
            "codeatlas-test-{}-{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        ));
        fs::create_dir(&root).unwrap();
        for (file, data) in entries {
            let path = root.join(file);
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::write(path, data).unwrap()
        }
        Self(root)
    }
    fn run(&self, path: &str) -> std::process::Output {
        Command::new(env!("CARGO_BIN_EXE_codeatlas"))
            .current_dir(&self.0)
            .args([".", "-o", path])
            .output()
            .unwrap()
    }
    fn read(&self, path: &str) -> String {
        let r = self.run(path);
        assert!(r.status.success(), "{}", String::from_utf8_lossy(&r.stderr));
        fs::read_to_string(self.0.join(path)).unwrap()
    }
    fn json(&self) -> Value {
        serde_json::from_str(&self.read("code.atlas.json")).unwrap()
    }
}
impl Drop for Project {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

#[test]
fn typescript_resolves_js_extension_and_indexes() {
    let p = Project::new(&[
        (
            "app.tsx",
            "import {run} from './lib/index.js'; import './lib';\nconst boot=()=>run()",
        ),
        ("lib/index.ts", "export function run(){}"),
    ]);
    let j = p.json();
    assert_eq!(j["files"][0]["imports"], serde_json::json!([1]));
    assert_eq!(j["symbols"][0]["line"], 2);
    assert_eq!(j["symbols"][0]["calls"][0], 1);
}
#[test]
fn rust_modules_and_qualified_calls() {
    let j = Project::new(&[
        ("src/lib.rs", "mod ops; fn go(){ ops::hit(); }"),
        ("src/ops.rs", "pub fn hit(){}"),
    ])
    .json();
    assert_eq!(j["files"][0]["imports"][0], 1);
    assert_eq!(j["symbols"][0]["calls"][0], 1);
}
#[test]
fn python_relative_import() {
    let j = Project::new(&[
        (
            "pkg/app.py",
            "from .calc import add\ndef main():\n    return add()",
        ),
        ("pkg/calc.py", "def add():\n    return 1"),
    ])
    .json();
    assert_eq!(j["symbols"][0]["calls"][0], 1);
}
#[test]
fn javascript_nested_ownership_and_cycles() {
    let j = Project::new(&[
        (
            "a.js",
            "const {b}=require('./b'); function a(){function x(){b();b()} x()}",
        ),
        ("b.js", "import './a';function b(){a()}"),
    ])
    .json();
    for (i, target) in [1, 2, 0].into_iter().enumerate() {
        assert_eq!(j["symbols"][i]["calls"], serde_json::json!([target]))
    }
}
#[test]
fn ambiguous_names_are_not_connected() {
    let j = Project::new(&[
        ("app.js", "import './b';import './c';function run(){send()}"),
        ("b.js", "function send(){}"),
        ("c.js", "function send(){}"),
    ])
    .json();
    assert_eq!(j["symbols"][0]["calls"], serde_json::json!([]))
}
#[test]
fn skips_ignored_and_inventory_files() {
    let j = Project::new(&[
        (".gitignore", "ignored.ts\n"),
        ("ignored.ts", ""),
        ("node_modules/x.js", ""),
        ("README.md", ""),
        ("bad.ts", "function ("),
        ("x.atlas.html", ""),
    ])
    .json();
    assert_eq!(j["files"].as_array().unwrap().len(), 2);
    assert_eq!(j["warnings"], 1);
}
#[test]
fn protects_existing_outputs_and_html_data() {
    let p = Project::new(&[("app.js", "class Example { '</script><img>'(){} }")]);
    let html = p.read("out.html");
    assert!(html.contains("\\u003c/script>"));
    assert!(!html.contains("</script><img>"));
    assert!(!p.run("out.html").status.success());
    assert_eq!(fs::read_to_string(p.0.join("out.html")).unwrap(), html)
}
#[test]
fn handles_empty_directory() {
    assert_eq!(Project::new(&[]).json()["files"], serde_json::json!([]))
}
