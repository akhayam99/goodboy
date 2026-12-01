use std::collections::BTreeMap;

pub const LINGER_AFTER_MS: u64 = 15_000;
pub const JOIN_WINDOW_MS: u64 = 20_000;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Family {
    pub label: String,
    pub prefix: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Event {
    Join,
    Mute,
    Unmute,
    Leave,
    Close,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Mark {
    pub at_ms: u64,
    pub label: String,
    pub event: Event,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Row {
    pub bundle: String,
    pub pid: i32,
    pub is_input: bool,
    pub is_output: bool,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Tick {
    pub at_ms: u64,
    pub rows: Vec<Row>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum MuteResult {
    NotMeasured,
    Keeps,
    Releases(u64),
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ReleaseResult {
    NotMeasured,
    After(u64),
    Held,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Measured {
    pub label: String,
    pub run: usize,
    pub bundle: Option<String>,
    pub join_to_input_ms: Option<u64>,
    pub mute: MuteResult,
    pub leave: ReleaseResult,
    pub close: ReleaseResult,
    pub mute_out: Option<(u64, u64)>,
    pub is_lingering: Option<bool>,
    pub others: Vec<String>,
    pub is_ambiguous: bool,
}

pub fn parse_mark(line: &str, last_label: Option<&str>) -> Option<(String, Event)> {
    let words: Vec<&str> = line.split_whitespace().collect();
    let (label, word) = match words.as_slice() {
        [word] => (last_label?.to_string(), *word),
        [label, word] => (label.to_lowercase(), *word),
        _ => return None,
    };
    let event = match word.to_lowercase().as_str() {
        "join" => Event::Join,
        "mute" => Event::Mute,
        "unmute" => Event::Unmute,
        "leave" => Event::Leave,
        "close" => Event::Close,
        _ => return None,
    };
    Some((label, event))
}

pub fn root_of(bundle: &str) -> &str {
    match bundle.match_indices('.').nth(2) {
        Some((index, _)) => &bundle[..index],
        None => bundle,
    }
}

fn is_in_family(bundle: &str, prefix: &str) -> bool {
    bundle == prefix
        || bundle
            .strip_prefix(prefix)
            .is_some_and(|rest| rest.starts_with('.'))
}

fn is_input_in(tick: &Tick, scope: &str) -> bool {
    tick.rows
        .iter()
        .any(|row| row.is_input && is_in_family(&row.bundle, scope))
}

fn is_exact_input_in(tick: &Tick, bundle: &str) -> bool {
    tick.rows
        .iter()
        .any(|row| row.bundle == bundle && row.is_input)
}

fn rising_in(ticks: &[Tick], from_ms: u64, to_ms: u64) -> Vec<(String, u64)> {
    let mut found: Vec<(String, u64)> = Vec::new();
    for (index, tick) in ticks.iter().enumerate() {
        if tick.at_ms < from_ms || tick.at_ms >= to_ms {
            continue;
        }
        let mut rising: Vec<&str> = tick
            .rows
            .iter()
            .filter(|row| row.is_input)
            .filter(|row| index == 0 || !is_exact_input_in(&ticks[index - 1], &row.bundle))
            .map(|row| row.bundle.as_str())
            .collect();
        rising.sort_unstable();
        rising.dedup();
        for bundle in rising {
            if !found.iter().any(|(seen, _)| seen == bundle) {
                found.push((bundle.to_string(), tick.at_ms));
            }
        }
    }
    found
}

fn distinct_roots(bundles: &[&str]) -> Vec<String> {
    let mut roots: Vec<String> = Vec::new();
    for bundle in bundles {
        let root = root_of(bundle).to_string();
        if !roots.contains(&root) {
            roots.push(root);
        }
    }
    roots
}

fn release_after(ticks: &[Tick], bundle: &str, at_ms: u64) -> ReleaseResult {
    let released = ticks
        .iter()
        .find(|tick| tick.at_ms >= at_ms && !is_input_in(tick, bundle));
    match released {
        Some(tick) => ReleaseResult::After(tick.at_ms - at_ms),
        None => ReleaseResult::Held,
    }
}

fn mute_in(ticks: &[Tick], bundle: &str, mute_at: u64, window_end: u64) -> MuteResult {
    let mut window = ticks
        .iter()
        .filter(|tick| tick.at_ms > mute_at && tick.at_ms <= window_end)
        .peekable();
    if window.peek().is_none() {
        return MuteResult::NotMeasured;
    }
    match window.find(|tick| !is_input_in(tick, bundle)) {
        Some(tick) => MuteResult::Releases(tick.at_ms - mute_at),
        None => MuteResult::Keeps,
    }
}

fn is_output_in(tick: &Tick, scope: &str) -> bool {
    tick.rows
        .iter()
        .any(|row| row.is_output && is_in_family(&row.bundle, scope))
}

fn mute_output_in(
    ticks: &[Tick],
    bundle: &str,
    mute_at: u64,
    window_end: u64,
) -> Option<(u64, u64)> {
    let window: Vec<&Tick> = ticks
        .iter()
        .filter(|tick| tick.at_ms > mute_at && tick.at_ms <= window_end)
        .collect();
    if window.is_empty() {
        return None;
    }
    let with_output = window
        .iter()
        .filter(|tick| is_output_in(tick, bundle))
        .count() as u64;
    Some((with_output, window.len() as u64))
}

fn lingering_after(ticks: &[Tick], bundle: &str, leave_at: u64) -> Option<bool> {
    let watched: Vec<&Tick> = ticks
        .iter()
        .filter(|tick| tick.at_ms >= leave_at + LINGER_AFTER_MS)
        .collect();
    if watched.is_empty() {
        return None;
    }
    Some(watched.iter().any(|tick| is_input_in(tick, bundle)))
}

fn at_of(marks: &[&Mark], event: Event) -> Option<u64> {
    marks
        .iter()
        .find(|mark| mark.event == event)
        .map(|mark| mark.at_ms)
}

fn measure_run(
    ticks: &[Tick],
    label: &str,
    run: usize,
    join_at: u64,
    end_ms: u64,
    marks: &[&Mark],
    families: &[Family],
) -> Measured {
    let rising = rising_in(ticks, join_at, end_ms.min(join_at + JOIN_WINDOW_MS));
    let family = families
        .iter()
        .find(|family| family.label == label)
        .map(|family| family.prefix.as_str());
    let chosen = match family {
        Some(prefix) => rising
            .iter()
            .find(|(bundle, _)| is_in_family(bundle, prefix)),
        None => rising.first(),
    };
    let Some((bundle, input_at)) = chosen else {
        let names: Vec<&str> = rising.iter().map(|(bundle, _)| bundle.as_str()).collect();
        return Measured {
            label: label.to_string(),
            run,
            bundle: None,
            join_to_input_ms: None,
            mute: MuteResult::NotMeasured,
            leave: ReleaseResult::NotMeasured,
            close: ReleaseResult::NotMeasured,
            mute_out: None,
            is_lingering: None,
            others: distinct_roots(&names),
            is_ambiguous: false,
        };
    };
    let (bundle, input_at) = (bundle.clone(), *input_at);
    let scope = family.unwrap_or_else(|| root_of(&bundle)).to_string();
    let outside: Vec<&str> = rising
        .iter()
        .map(|(other, _)| other.as_str())
        .filter(|other| !is_in_family(other, &scope))
        .collect();
    let others = distinct_roots(&outside);
    let mut mute_out = None;
    let mute = match at_of(marks, Event::Mute) {
        None => MuteResult::NotMeasured,
        Some(mute_at) => {
            let after_mute: Vec<&Mark> = marks
                .iter()
                .copied()
                .filter(|mark| mark.at_ms > mute_at)
                .collect();
            let window_end = at_of(&after_mute, Event::Unmute)
                .or_else(|| at_of(&after_mute, Event::Leave))
                .or_else(|| at_of(&after_mute, Event::Close))
                .unwrap_or(end_ms);
            mute_out = mute_output_in(ticks, &scope, mute_at, window_end);
            mute_in(ticks, &scope, mute_at, window_end)
        }
    };
    let release_of = |event: Event| match at_of(marks, event) {
        Some(at_ms) => release_after(ticks, &scope, at_ms),
        None => ReleaseResult::NotMeasured,
    };
    Measured {
        label: label.to_string(),
        run,
        join_to_input_ms: Some(input_at - join_at),
        mute,
        leave: release_of(Event::Leave),
        close: release_of(Event::Close),
        mute_out,
        is_lingering: at_of(marks, Event::Leave)
            .and_then(|leave_at| lingering_after(ticks, &scope, leave_at)),
        bundle: Some(bundle),
        is_ambiguous: family.is_none() && !others.is_empty(),
        others,
    }
}

pub fn measure(ticks: &[Tick], marks: &[Mark], families: &[Family]) -> Vec<Measured> {
    let mut labels: Vec<&str> = Vec::new();
    for mark in marks {
        if !labels.contains(&mark.label.as_str()) {
            labels.push(mark.label.as_str());
        }
    }
    labels
        .into_iter()
        .flat_map(|label| {
            let own: Vec<&Mark> = marks.iter().filter(|mark| mark.label == label).collect();
            let joins: Vec<u64> = own
                .iter()
                .filter(|mark| mark.event == Event::Join)
                .map(|mark| mark.at_ms)
                .collect();
            joins
                .iter()
                .enumerate()
                .map(|(index, join_at)| {
                    let end_ms = joins.get(index + 1).copied().unwrap_or(u64::MAX);
                    let in_run: Vec<&Mark> = own
                        .iter()
                        .copied()
                        .filter(|mark| mark.at_ms >= *join_at && mark.at_ms < end_ms)
                        .collect();
                    measure_run(ticks, label, index + 1, *join_at, end_ms, &in_run, families)
                })
                .collect::<Vec<_>>()
        })
        .collect()
}

fn seconds(ms: u64) -> String {
    format!("{:.1} s", ms as f64 / 1000.0)
}

fn mute_text(result: &MuteResult) -> String {
    match result {
        MuteResult::NotMeasured => "not measured".to_string(),
        MuteResult::Keeps => "input stays".to_string(),
        MuteResult::Releases(ms) => format!("input released after {}", seconds(*ms)),
    }
}

fn release_text(result: &ReleaseResult) -> String {
    match result {
        ReleaseResult::NotMeasured => "not measured".to_string(),
        ReleaseResult::After(ms) => seconds(*ms),
        ReleaseResult::Held => "never released".to_string(),
    }
}

fn mute_out_text(value: Option<(u64, u64)>) -> String {
    match value {
        None => "not measured".to_string(),
        Some((with_output, total)) => format!("{with_output} of {total} s"),
    }
}

fn linger_text(value: Option<bool>) -> String {
    match value {
        None => "not measured".to_string(),
        Some(true) => "yes".to_string(),
        Some(false) => "no".to_string(),
    }
}

pub fn others_text(others: &[String]) -> String {
    match others.is_empty() {
        true => "none".to_string(),
        false => others.join(", "),
    }
}

pub fn bundle_text(item: &Measured) -> String {
    let bundle = item.bundle.as_deref().unwrap_or("none");
    match item.is_ambiguous {
        true => format!("{bundle} (ambiguous)"),
        false => bundle.to_string(),
    }
}

pub fn render_measured(measured: &[Measured]) -> String {
    let mut lines = vec![
        "| app | run | bundle id | other input after join | join to input | mute | leave to release | close to release | output while muted | lingering mic |"
            .to_string(),
        "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |".to_string(),
    ];
    for item in measured {
        let join = item
            .join_to_input_ms
            .map_or("no input seen".to_string(), seconds);
        lines.push(format!(
            "| {} | {} | {} | {} | {} | {} | {} | {} | {} | {} |",
            item.label,
            item.run,
            bundle_text(item),
            others_text(&item.others),
            join,
            mute_text(&item.mute),
            release_text(&item.leave),
            release_text(&item.close),
            mute_out_text(item.mute_out),
            linger_text(item.is_lingering),
        ));
    }
    lines.join("\n")
}

pub fn render_seen(ticks: &[Tick]) -> String {
    let mut seen: BTreeMap<&str, (u64, u64, u64)> = BTreeMap::new();
    for tick in ticks {
        for row in &tick.rows {
            let entry = seen
                .entry(row.bundle.as_str())
                .or_insert((tick.at_ms, 0, 0));
            entry.1 += u64::from(row.is_input);
            entry.2 += u64::from(row.is_output);
        }
    }
    let mut lines = vec![
        "| bundle id | first seen | ticks with input | ticks with output |".to_string(),
        "| --- | --- | --- | --- |".to_string(),
    ];
    for (bundle, (first_ms, inputs, outputs)) in seen {
        lines.push(format!(
            "| {bundle} | {} | {inputs} | {outputs} |",
            seconds(first_ms)
        ));
    }
    lines.join("\n")
}

pub fn render_summary(ticks: &[Tick], marks: &[Mark], families: &[Family]) -> String {
    let measured = measure(ticks, marks, families);
    let first = match measured.is_empty() {
        true => "no marks typed, so nothing measured. Type `<app> join`, `<app> mute`, `<app> unmute`, `<app> leave`, `<app> close` while the probe runs.".to_string(),
        false => render_measured(&measured),
    };
    format!(
        "summary\n\nmeasured\n\n{first}\n\nbundle ids seen\n\n{}\n",
        render_seen(ticks)
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn row(bundle: &str, is_input: bool) -> Row {
        Row {
            bundle: bundle.to_string(),
            pid: 100,
            is_input,
            is_output: is_input,
        }
    }

    fn tick(at_s: u64, rows: Vec<Row>) -> Tick {
        Tick {
            at_ms: at_s * 1000,
            rows,
        }
    }

    fn mark(at_s: u64, label: &str, event: Event) -> Mark {
        Mark {
            at_ms: at_s * 1000,
            label: label.to_string(),
            event,
        }
    }

    fn call_ticks(input_by_second: &[bool]) -> Vec<Tick> {
        input_by_second
            .iter()
            .enumerate()
            .map(|(second, is_input)| {
                let rows = match is_input {
                    true => vec![row("com.acme.callapp", true)],
                    false => Vec::new(),
                };
                tick(second as u64, rows)
            })
            .collect()
    }

    #[test]
    fn it_parses_a_mark_line() {
        assert_eq!(
            parse_mark("Zoom join", None),
            Some(("zoom".to_string(), Event::Join))
        );
        assert_eq!(
            parse_mark("unmute", Some("zoom")),
            Some(("zoom".to_string(), Event::Unmute))
        );
        assert_eq!(parse_mark("unmute", None), None);
        assert_eq!(parse_mark("zoom dance", None), None);
        assert_eq!(parse_mark("a b c", None), None);
    }

    #[test]
    fn it_measures_join_mute_and_leave() {
        let ticks = call_ticks(&[
            false, false, false, true, true, true, true, true, true, false, false,
        ]);
        let marks = vec![
            mark(1, "zoom", Event::Join),
            mark(4, "zoom", Event::Mute),
            mark(6, "zoom", Event::Unmute),
            mark(7, "zoom", Event::Leave),
        ];
        let measured = measure(&ticks, &marks, &[]);
        assert_eq!(measured.len(), 1);
        assert_eq!(measured[0].bundle.as_deref(), Some("com.acme.callapp"));
        assert_eq!(measured[0].join_to_input_ms, Some(2000));
        assert_eq!(measured[0].mute, MuteResult::Keeps);
        assert_eq!(measured[0].leave, ReleaseResult::After(2000));
        assert_eq!(measured[0].close, ReleaseResult::NotMeasured);
    }

    #[test]
    fn it_reports_an_input_released_by_mute() {
        let ticks = call_ticks(&[false, true, true, false, false, true, true]);
        let marks = vec![
            mark(0, "meet", Event::Join),
            mark(2, "meet", Event::Mute),
            mark(5, "meet", Event::Unmute),
        ];
        let measured = measure(&ticks, &marks, &[]);
        assert_eq!(measured[0].mute, MuteResult::Releases(1000));
    }

    #[test]
    fn it_reports_a_mic_held_to_the_end() {
        let ticks = call_ticks(&[true, true, true, true]);
        let marks = vec![
            mark(0, "discord", Event::Join),
            mark(2, "discord", Event::Close),
        ];
        let measured = measure(&ticks, &marks, &[]);
        assert_eq!(measured[0].close, ReleaseResult::Held);
    }

    #[test]
    fn it_splits_runs_at_each_join() {
        let ticks = call_ticks(&[false, true, true, false, false, true, true, false]);
        let marks = vec![
            mark(0, "slack", Event::Join),
            mark(2, "slack", Event::Leave),
            mark(4, "slack", Event::Join),
            mark(6, "slack", Event::Leave),
        ];
        let measured = measure(&ticks, &marks, &[]);
        assert_eq!(measured.len(), 2);
        assert_eq!(measured[0].run, 1);
        assert_eq!(measured[1].run, 2);
        assert_eq!(measured[1].join_to_input_ms, Some(1000));
        assert_eq!(measured[1].leave, ReleaseResult::After(1000));
    }

    #[test]
    fn it_reports_no_input_when_the_app_never_took_the_mic() {
        let ticks = call_ticks(&[false, false, false]);
        let marks = vec![mark(0, "zoom", Event::Join)];
        let measured = measure(&ticks, &marks, &[]);
        assert_eq!(measured[0].bundle, None);
        assert_eq!(measured[0].join_to_input_ms, None);
    }

    #[test]
    fn it_renders_the_measured_table_and_the_seen_table() {
        let ticks = call_ticks(&[false, true, true, false]);
        let marks = vec![mark(0, "zoom", Event::Join), mark(2, "zoom", Event::Leave)];
        let text = render_summary(&ticks, &marks, &[]);
        assert!(
            text.contains("| zoom | 1 | com.acme.callapp | none | 1.0 s | not measured | 1.0 s |")
        );
        assert!(text.contains("| com.acme.callapp | 1.0 s | 2 | 2 |"));
    }

    fn long_call(is_held_after_leave: bool) -> Vec<Tick> {
        let held_until = match is_held_after_leave {
            true => 60,
            false => 31,
        };
        let flags: Vec<bool> = (0..=60)
            .map(|second| (1..held_until).contains(&second))
            .collect();
        call_ticks(&flags)
    }

    fn long_marks() -> Vec<Mark> {
        vec![
            mark(0, "meet", Event::Join),
            mark(5, "meet", Event::Mute),
            mark(25, "meet", Event::Unmute),
            mark(30, "meet", Event::Leave),
        ]
    }

    #[test]
    fn it_counts_output_ticks_in_the_mute_window() {
        let measured = measure(&long_call(false), &long_marks(), &[]);
        assert_eq!(measured[0].mute_out, Some((20, 20)));
    }

    #[test]
    fn it_reports_no_lingering_mic_when_the_input_ends_with_the_call() {
        let measured = measure(&long_call(false), &long_marks(), &[]);
        assert_eq!(measured[0].is_lingering, Some(false));
    }

    #[test]
    fn it_reports_a_lingering_mic_held_past_the_watch() {
        let measured = measure(&long_call(true), &long_marks(), &[]);
        assert_eq!(measured[0].is_lingering, Some(true));
    }

    #[test]
    fn it_does_not_measure_lingering_without_a_watch() {
        let ticks = call_ticks(&[false, true, true, false]);
        let marks = vec![mark(0, "zoom", Event::Join), mark(2, "zoom", Event::Leave)];
        assert_eq!(measure(&ticks, &marks, &[])[0].is_lingering, None);
    }

    fn two_apps_rise(first: &str, second: &str) -> Vec<Tick> {
        vec![
            tick(0, vec![]),
            tick(1, vec![row(first, true)]),
            tick(2, vec![row(first, true), row(second, true)]),
            tick(3, vec![row(first, true), row(second, true)]),
            tick(4, vec![]),
        ]
    }

    fn family(label: &str, prefix: &str) -> Family {
        Family {
            label: label.to_string(),
            prefix: prefix.to_string(),
        }
    }

    #[test]
    fn it_marks_a_run_ambiguous_when_two_apps_rise_after_join() {
        let ticks = two_apps_rise("com.acme.dictate", "com.northwind.callapp");
        let marks = vec![mark(0, "zoom", Event::Join), mark(3, "zoom", Event::Leave)];
        let measured = measure(&ticks, &marks, &[]);
        assert!(measured[0].is_ambiguous);
        assert_eq!(
            measured[0].others,
            vec!["com.northwind.callapp".to_string()]
        );
        let text = render_measured(&measured);
        assert!(text.contains("com.acme.dictate (ambiguous) | com.northwind.callapp |"));
    }

    #[test]
    fn it_credits_the_app_of_the_family_and_not_the_first_input() {
        let ticks = two_apps_rise("com.acme.dictate", "com.northwind.callapp");
        let marks = vec![mark(0, "zoom", Event::Join), mark(3, "zoom", Event::Leave)];
        let families = vec![family("zoom", "com.northwind.callapp")];
        let measured = measure(&ticks, &marks, &families);
        assert_eq!(measured[0].bundle.as_deref(), Some("com.northwind.callapp"));
        assert_eq!(measured[0].join_to_input_ms, Some(2000));
        assert_eq!(measured[0].leave, ReleaseResult::After(1000));
        assert!(!measured[0].is_ambiguous);
        assert_eq!(measured[0].others, vec!["com.acme.dictate".to_string()]);
    }

    #[test]
    fn it_reports_no_input_when_only_another_family_rose() {
        let ticks = two_apps_rise("com.acme.dictate", "com.acme.other");
        let marks = vec![mark(0, "zoom", Event::Join)];
        let families = vec![family("zoom", "com.northwind.callapp")];
        let measured = measure(&ticks, &marks, &families);
        assert_eq!(measured[0].bundle, None);
        assert!(!measured[0].is_ambiguous);
        assert_eq!(
            measured[0].others,
            vec!["com.acme.dictate".to_string(), "com.acme.other".to_string()]
        );
    }

    #[test]
    fn it_follows_a_family_across_its_helper_processes() {
        let ticks = vec![
            tick(0, vec![]),
            tick(1, vec![row("com.northwind.callapp.helper", true)]),
            tick(2, vec![row("com.northwind.callapp", true)]),
            tick(3, vec![row("com.northwind.callapp", true)]),
            tick(4, vec![]),
        ];
        let marks = vec![mark(0, "zoom", Event::Join), mark(3, "zoom", Event::Leave)];
        let families = vec![family("zoom", "com.northwind.callapp")];
        let measured = measure(&ticks, &marks, &families);
        assert_eq!(measured[0].leave, ReleaseResult::After(1000));
        assert!(!measured[0].is_ambiguous);
    }

    #[test]
    fn it_ignores_an_input_that_rose_long_after_the_join_window() {
        let mut ticks = vec![tick(0, vec![])];
        ticks.extend((1..60).map(|second| tick(second, vec![])));
        ticks.push(tick(60, vec![row("com.acme.dictate", true)]));
        let marks = vec![mark(0, "zoom", Event::Join)];
        let measured = measure(&ticks, &marks, &[]);
        assert_eq!(measured[0].bundle, None);
    }

    #[test]
    fn it_matches_a_family_on_a_dot_boundary() {
        assert!(is_in_family("us.zoom.xos", "us.zoom.xos"));
        assert!(is_in_family("us.zoom.xos.helper", "us.zoom.xos"));
        assert!(!is_in_family("us.zoom.xos2", "us.zoom.xos"));
        assert_eq!(
            root_of("com.google.Chrome.helper.Renderer"),
            "com.google.Chrome"
        );
        assert_eq!(root_of("pid:42"), "pid:42");
    }

    #[test]
    fn it_says_so_when_no_mark_was_typed() {
        let text = render_summary(&call_ticks(&[true]), &[], &[]);
        assert!(text.contains("no marks typed"));
    }
}
