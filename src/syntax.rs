use tree_sitter::{Language, Node, Parser};

#[derive(Default)]
pub struct Unit {
    pub imports: Vec<String>,
    pub functions: Vec<Function>,
    pub partial: bool,
}
pub struct Function {
    pub name: String,
    pub line: usize,
    pub calls: Vec<String>,
}

pub fn grammar(ext: &str) -> Option<(&'static str, Language)> {
    Some(match ext {
        "tsx" => ("TypeScript", tree_sitter_typescript::LANGUAGE_TSX.into()),
        "ts" | "cts" | "mts" => (
            "TypeScript",
            tree_sitter_typescript::LANGUAGE_TYPESCRIPT.into(),
        ),
        "js" | "jsx" | "cjs" | "mjs" => ("JavaScript", tree_sitter_javascript::LANGUAGE.into()),
        "py" | "pyi" => ("Python", tree_sitter_python::LANGUAGE.into()),
        "rs" => ("Rust", tree_sitter_rust::LANGUAGE.into()),
        _ => return None,
    })
}

fn text<'a>(n: Node, src: &'a str) -> &'a str {
    &src[n.byte_range()]
}
fn field<'a>(n: Node, src: &'a str, key: &str) -> Option<&'a str> {
    n.child_by_field_name(key).map(|v| text(v, src))
}

pub fn parse(parser: &mut Parser, src: &str, lang: &str) -> Option<Unit> {
    let tree = parser.parse(src, None)?;
    let root = tree.root_node();
    let mut unit = Unit {
        partial: root.has_error(),
        ..Unit::default()
    };
    // Track lexical ownership without recursing on untrusted syntax depth.
    let mut stack = vec![(root, None::<usize>)];
    while let Some((n, mut owner)) = stack.pop() {
        let name = match n.kind() {
            "function_declaration"
            | "generator_function_declaration"
            | "function_item"
            | "method_definition"
            | "function_definition" => field(n, src, "name"),
            "variable_declarator"
                if n.child_by_field_name("value").is_some_and(|v| {
                    matches!(v.kind(), "arrow_function" | "function_expression")
                }) =>
            {
                field(n, src, "name")
            }
            _ => None,
        };
        if let Some(name) = name {
            owner = Some(unit.functions.len());
            unit.functions.push(Function {
                name: name.into(),
                line: n.start_position().row + 1,
                calls: vec![],
            });
        }
        match n.kind() {
            "import_statement" if lang == "Python" => {
                let mut cursor = n.walk();
                for child in n.named_children(&mut cursor) {
                    unit.imports
                        .push(field(child, src, "name").unwrap_or(text(child, src)).into());
                }
            }
            "import_from_statement" => {
                if let Some(s) = field(n, src, "module_name") {
                    unit.imports.push(s.into())
                }
            }
            "import_statement" | "export_statement" => {
                if let Some(s) = field(n, src, "source") {
                    unit.imports.push(s.trim_matches(['\'', '"']).into())
                }
            }
            "mod_item" if n.child_by_field_name("body").is_none() => {
                if let Some(s) = field(n, src, "name") {
                    unit.imports.push(s.into())
                }
            }
            "use_declaration" => {
                if let Some(s) = field(n, src, "argument") {
                    unit.imports.push(s.into())
                }
            }
            "call" | "call_expression" => {
                if let Some(f) = n.child_by_field_name("function") {
                    match text(f, src) {
                        "require" | "import" => {
                            if let Some(s) = n
                                .child_by_field_name("arguments")
                                .and_then(|a| a.named_child(0))
                                .filter(|s| s.kind() == "string")
                            {
                                unit.imports
                                    .push(text(s, src).trim_matches(['\'', '"']).into());
                            }
                        }
                        s if matches!(f.kind(), "identifier" | "scoped_identifier") => {
                            if let Some(id) = owner {
                                unit.functions[id].calls.push(s.rsplit("::").next()?.into())
                            }
                        }
                        _ => (),
                    }
                }
            }
            _ => (),
        }
        let mut cursor = n.walk();
        let children = n.named_children(&mut cursor).collect::<Vec<_>>();
        stack.extend(children.into_iter().rev().map(|child| (child, owner)));
    }
    Some(unit)
}
