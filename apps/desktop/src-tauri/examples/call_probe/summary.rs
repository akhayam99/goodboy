use std::collections::BTreeMap;

pub const LINGER_AFTER_MS: u64 = 15_000;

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

fn is_input_in(tick: &Tick, bundle: &str) -> bool {
    tick.rows
        .iter()
        .any(|row| row.bundle == bundle && row.is_input)
}

fn first_rising_bundle(ticks: &[Tick], from_ms: u64, to_ms: u64) -> Option<(String, u64)> {
    ticks.iter().enumerate().find_map(|(index, tick)| {
        if tick.at_ms < from_ms || tick.at_ms >= to_ms {
            return None;
        }
        let mut rising: Vec<&str> = tick
            .rows
            .iter()
            .filter(|row| row.is_input)
            .filter(|row| index == 0 || !is_input_in(&ticks[index - 1], &row.bundle))
            .map(|row| row.bundle.as_str())
            .collect();
        rising.sort_unstable();
        rising
            .first()
            .map(|bundle| (bundle.to_string(), tick.at_ms))
    })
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

fn is_output_in(tick: &Tick, bundle: &str) -> bool {
    tick.rows
        .iter()
        .any(|row| row.bundle == bundle && row.is_output)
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
) -> Measured {
    let rising = first_rising_bundle(ticks, join_at, end_ms);
    let Some((bundle, input_at)) = rising else {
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
        };
    };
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
            mute_out = mute_output_in(ticks, &bundle, mute_at, window_end);
            mute_in(ticks, &bundle, mute_at, window_end)
        }
    };
    let release_of = |event: Event| match at_of(marks, event) {
        Some(at_ms) => release_after(ticks, &bundle, at_ms),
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
            .and_then(|leave_at| lingering_after(ticks, &bundle, leave_at)),
        bundle: Some(bundle),
    }
}

pub fn measure(ticks: &[Tick], marks: &[Mark]) -> Vec<Measured> {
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
                    measure_run(ticks, label, index + 1, *join_at, end_ms, &in_run)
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

pub fn render_measured(measured: &[Measured]) -> String {
    let mut lines = vec![
        "| app | run | bundle id | join to input | mute | leave to release | close to release | output while muted | lingering mic |"
            .to_string(),
        "| --- | --- | --- | --- | --- | --- | --- | --- | --- |".to_string(),
    ];
    for item in measured {
        let join = item
            .join_to_input_ms
            .map_or("no input seen".to_string(), seconds);
        lines.push(format!(
            "| {} | {} | {} | {} | {} | {} | {} | {} | {} |",
            item.label,
            item.run,
            item.bundle.as_deref().unwrap_or("none"),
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

pub fn render_summary(ticks: &[Tick], marks: &[Mark]) -> String {
    let measured = measure(ticks, marks);
    let first = if measured.is_empty() {
        "no marks typed, so nothing measured. Type `<app> join`, `<app> mute`, `<app> unmute`, `<app> leave`, `<app> close` while the probe runs.".to_string()
    } else {
        render_measured(&measured)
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
                let rows = if *is_input {
                    vec![row("com.acme.callapp", true)]
                } else {
                    Vec::new()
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
        let measured = measure(&ticks, &marks);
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
        let measured = measure(&ticks, &marks);
        assert_eq!(measured[0].mute, MuteResult::Releases(1000));
    }

    #[test]
    fn it_reports_a_mic_held_to_the_end() {
        let ticks = call_ticks(&[true, true, true, true]);
        let marks = vec![
            mark(0, "discord", Event::Join),
            mark(2, "discord", Event::Close),
        ];
        let measured = measure(&ticks, &marks);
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
        let measured = measure(&ticks, &marks);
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
        let measured = measure(&ticks, &marks);
        assert_eq!(measured[0].bundle, None);
        assert_eq!(measured[0].join_to_input_ms, None);
    }

    #[test]
    fn it_renders_the_measured_table_and_the_seen_table() {
        let ticks = call_ticks(&[false, true, true, false]);
        let marks = vec![mark(0, "zoom", Event::Join), mark(2, "zoom", Event::Leave)];
        let text = render_summary(&ticks, &marks);
        assert!(text.contains("| zoom | 1 | com.acme.callapp | 1.0 s | not measured | 1.0 s |"));
        assert!(text.contains("| com.acme.callapp | 1.0 s | 2 | 2 |"));
    }

    fn long_call(is_held_after_leave: bool) -> Vec<Tick> {
        let held_until = if is_held_after_leave { 60 } else { 31 };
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
        let measured = measure(&long_call(false), &long_marks());
        assert_eq!(measured[0].mute_out, Some((20, 20)));
    }

    #[test]
    fn it_reports_no_lingering_mic_when_the_input_ends_with_the_call() {
        let measured = measure(&long_call(false), &long_marks());
        assert_eq!(measured[0].is_lingering, Some(false));
    }

    #[test]
    fn it_reports_a_lingering_mic_held_past_the_watch() {
        let measured = measure(&long_call(true), &long_marks());
        assert_eq!(measured[0].is_lingering, Some(true));
    }

    #[test]
    fn it_does_not_measure_lingering_without_a_watch() {
        let ticks = call_ticks(&[false, true, true, false]);
        let marks = vec![mark(0, "zoom", Event::Join), mark(2, "zoom", Event::Leave)];
        assert_eq!(measure(&ticks, &marks)[0].is_lingering, None);
    }

    #[test]
    fn it_says_so_when_no_mark_was_typed() {
        let text = render_summary(&call_ticks(&[true]), &[]);
        assert!(text.contains("no marks typed"));
    }
}
