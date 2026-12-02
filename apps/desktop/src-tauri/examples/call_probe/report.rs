use std::path::{Path, PathBuf};

use crate::guide::AppSpec;
use crate::summary::{measure, render_measured, render_seen, Family, Mark, Tick};
use crate::verdict::render_verdict;

pub const OUT_FOLDER: &str = ".call-probe";

pub fn render_csv(ticks: &[Tick], marks: &[Mark]) -> String {
    let mut lines: Vec<(u64, String)> = Vec::new();
    for tick in ticks {
        for row in &tick.rows {
            lines.push((
                tick.at_ms,
                format!(
                    "tick,{},,,{},{},{},{}",
                    tick.at_ms,
                    row.bundle,
                    row.pid,
                    u8::from(row.is_input),
                    u8::from(row.is_output)
                ),
            ));
        }
    }
    for mark in marks {
        lines.push((
            mark.at_ms,
            format!("mark,{},{},{:?},,,,", mark.at_ms, mark.label, mark.event),
        ));
    }
    lines.sort_by_key(|line| line.0);
    let mut out = vec!["kind,t_ms,label,event,bundle,pid,input,output".to_string()];
    out.extend(lines.into_iter().map(|line| line.1));
    out.join("\n") + "\n"
}

pub fn render_guided(
    ticks: &[Tick],
    marks: &[Mark],
    apps: &[&AppSpec],
    skipped: &[&AppSpec],
    families: &[Family],
) -> String {
    let measured = measure(ticks, marks, families);
    format!(
        "verdict\n\n{}\n\nmeasured\n\n{}\n\nbundle ids seen\n\n{}\n",
        render_verdict(&measured, apps, skipped),
        render_measured(&measured),
        render_seen(ticks)
    )
}

pub fn out_dir(args: &[String]) -> PathBuf {
    let position = args.iter().position(|arg| arg == "--out");
    match position.and_then(|index| args.get(index + 1)) {
        Some(dir) => PathBuf::from(dir),
        None => std::env::current_dir()
            .unwrap_or_else(|_| std::env::temp_dir())
            .join(OUT_FOLDER),
    }
}

pub fn write_report(dir: &Path, csv: &str, text: &str) -> std::io::Result<(PathBuf, PathBuf)> {
    std::fs::create_dir_all(dir)?;
    let stem = format!(
        "call-probe-{}",
        chrono::Local::now().format("%Y%m%d-%H%M%S")
    );
    let csv_path = dir.join(format!("{stem}.csv"));
    let text_path = dir.join(format!("{stem}.md"));
    std::fs::write(&csv_path, csv)?;
    std::fs::write(&text_path, text)?;
    Ok((csv_path, text_path))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::guide::APPS;
    use crate::summary::{Event, Row};

    fn tick(at_ms: u64, is_input: bool) -> Tick {
        Tick {
            at_ms,
            rows: vec![Row {
                bundle: "com.acme.callapp".to_string(),
                pid: 42,
                is_input,
                is_output: true,
            }],
        }
    }

    #[test]
    fn it_writes_one_csv_row_per_tick_and_per_mark_in_time_order() {
        let ticks = vec![tick(0, false), tick(1000, true)];
        let marks = vec![Mark {
            at_ms: 500,
            label: "zoom".to_string(),
            event: Event::Join,
        }];
        let csv = render_csv(&ticks, &marks);
        let lines: Vec<&str> = csv.lines().collect();
        assert_eq!(lines[0], "kind,t_ms,label,event,bundle,pid,input,output");
        assert_eq!(lines[1], "tick,0,,,com.acme.callapp,42,0,1");
        assert_eq!(lines[2], "mark,500,zoom,Join,,,,");
        assert_eq!(lines[3], "tick,1000,,,com.acme.callapp,42,1,1");
    }

    #[test]
    fn it_prints_the_verdict_before_the_measured_table() {
        let ticks = vec![tick(0, false), tick(1000, true), tick(2000, true)];
        let marks = vec![
            Mark {
                at_ms: 0,
                label: "zoom".to_string(),
                event: Event::Join,
            },
            Mark {
                at_ms: 1500,
                label: "zoom".to_string(),
                event: Event::Leave,
            },
        ];
        let text = render_guided(&ticks, &marks, &[&APPS[2], &APPS[3]], &[], &[]);
        let verdict = text.find("verdict\n").expect("verdict");
        let measured = text.find("\nmeasured\n").expect("measured");
        assert!(verdict < measured);
        assert!(text.contains("| discord | not measured"));
    }

    #[test]
    fn it_reads_the_out_dir_flag_or_falls_back_to_the_repo_folder() {
        let args = vec!["--out".to_string(), "somewhere".to_string()];
        assert_eq!(out_dir(&args), PathBuf::from("somewhere"));
        assert!(out_dir(&[]).ends_with(OUT_FOLDER));
    }

    #[test]
    fn it_creates_the_folder_and_writes_both_files() {
        let dir = std::env::temp_dir()
            .join(format!("call-probe-test-{}", std::process::id()))
            .join("nested");
        let (csv_path, text_path) = write_report(&dir, "a,b\n", "verdict\n").expect("written");
        assert_eq!(std::fs::read_to_string(csv_path).expect("csv"), "a,b\n");
        assert_eq!(
            std::fs::read_to_string(text_path).expect("text"),
            "verdict\n"
        );
        let _ = std::fs::remove_dir_all(dir.parent().expect("parent"));
    }
}
