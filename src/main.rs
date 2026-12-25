mod scan;
mod syntax;
use std::{env, fs, io::Write, path::PathBuf, process::ExitCode};

fn run() -> Result<(), Box<dyn std::error::Error>> {
    let mut args = env::args_os().skip(1);
    let mut directory = None;
    let mut output = None;
    let mut force = false;
    while let Some(arg) = args.next() {
        match arg.to_str() {
            Some("--help" | "-h") => {
                println!("codeatlas [DIRECTORY] [-o PATH.html|PATH.json] [--force]\nDefault: current directory → code.atlas.html");
                return Ok(());
            }
            Some("-o" | "--output") => {
                output = Some(PathBuf::from(args.next().ok_or("Missing output path")?))
            }
            Some("--force") => force = true,
            Some(s) if s.starts_with('-') => return Err(format!("Unknown option {s}").into()),
            _ if directory.is_none() => directory = Some(PathBuf::from(arg)),
            _ => return Err("Expected one directory".into()),
        }
    }
    let root = directory.unwrap_or_else(|| ".".into()).canonicalize()?;
    if !root.is_dir() {
        return Err("Expected a directory".into());
    }
    let output = output.unwrap_or_else(|| "code.atlas.html".into());
    let atlas = scan::analyze(&root, output.canonicalize().ok().as_deref())?;
    let data = serde_json::to_string(&atlas)?;
    let content = match output.extension().and_then(|s| s.to_str()) {
        Some("json") => data,
        Some("html") => include_str!("../dist/viewer.html").replacen(
            "__ATLAS_DATA__",
            &data.replace('<', "\\u003c"),
            1,
        ),
        _ => return Err("Use an .html or .json output path".into()),
    };
    let mut file = fs::OpenOptions::new()
        .write(true)
        .create(true)
        .create_new(!force)
        .truncate(force)
        .open(&output)
        .map_err(|e| {
            format!(
                "{}: {e} (use --force to replace an existing map)",
                output.display()
            )
        })?;
    file.write_all(content.as_bytes())?;
    println!(
        "{} files · {} functions · {} warnings → {}",
        atlas.files.len(),
        atlas.symbols.len(),
        atlas.warnings,
        output.display()
    );
    Ok(())
}

fn main() -> ExitCode {
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("codeatlas: {e}");
            ExitCode::FAILURE
        }
    }
}
