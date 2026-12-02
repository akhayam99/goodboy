use crate::guide::AppSpec;
use crate::summary::{bundle_text, others_text, Measured, MuteResult, ReleaseResult};

const AUTO_END_RELEASE_MS: u64 = 15_000;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Promise {
    pub is_offer: bool,
    pub is_mute_follow: bool,
    pub is_auto_end: bool,
}

pub fn promise_of(measured: &Measured) -> Promise {
    let is_offer = measured.bundle.is_some() && !measured.is_ambiguous;
    let is_mute_follow = is_offer && matches!(measured.mute, MuteResult::Releases(_));
    let is_output_steady = measured
        .mute_out
        .is_some_and(|(with_output, total)| total > 0 && with_output * 10 >= total * 9);
    let is_leave_prompt = matches!(
        measured.leave,
        ReleaseResult::After(ms) if ms <= AUTO_END_RELEASE_MS
    );
    Promise {
        is_offer,
        is_mute_follow,
        is_auto_end: is_offer
            && is_leave_prompt
            && is_output_steady
            && measured.is_lingering == Some(false),
    }
}

fn yes_no(value: bool) -> &'static str {
    match value {
        true => "yes",
        false => "no",
    }
}

fn seconds(ms: u64) -> String {
    format!("{:.1} s", ms as f64 / 1000.0)
}

fn mute_text(result: &MuteResult) -> String {
    match result {
        MuteResult::NotMeasured => "not measured".to_string(),
        MuteResult::Keeps => "yes".to_string(),
        MuteResult::Releases(ms) => format!("no, released after {}", seconds(*ms)),
    }
}

fn leave_text(result: &ReleaseResult) -> String {
    match result {
        ReleaseResult::NotMeasured => "not measured".to_string(),
        ReleaseResult::After(ms) => seconds(*ms),
        ReleaseResult::Held => "never".to_string(),
    }
}

fn linger_text(value: Option<bool>) -> &'static str {
    match value {
        None => "not measured",
        Some(true) => "yes",
        Some(false) => "no",
    }
}

fn measured_row(spec: &AppSpec, run: &Measured) -> String {
    let promise = promise_of(run);
    format!(
        "| {} | {} | {} | {} | {} | {} | {} | {} | {} | {} |",
        spec.key,
        bundle_text(run),
        others_text(&run.others),
        run.join_to_input_ms
            .map_or("no input seen".to_string(), seconds),
        mute_text(&run.mute),
        leave_text(&run.leave),
        linger_text(run.is_lingering),
        yes_no(promise.is_offer),
        yes_no(promise.is_mute_follow),
        yes_no(promise.is_auto_end),
    )
}

fn unmeasured_row(spec: &AppSpec) -> String {
    format!(
        "| {} | not measured | not measured | not measured | not measured | not measured | not measured | no | no | no |",
        spec.key
    )
}

pub fn render_verdict(measured: &[Measured], apps: &[&AppSpec], skipped: &[&AppSpec]) -> String {
    let mut lines = vec![
        "| app | bundle id | other input after join | join to input | mute keeps input | leave to release | lingering mic | offer | follow mute | auto end |".to_string(),
        "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |".to_string(),
    ];
    for spec in apps {
        let is_skipped = skipped.iter().any(|other| other.key == spec.key);
        let run = measured.iter().find(|item| item.label == spec.key);
        match run {
            Some(run) if !is_skipped => lines.push(measured_row(spec, run)),
            _ => lines.push(unmeasured_row(spec)),
        }
    }
    lines.join("\n")
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::guide::APPS;

    fn run(label: &str) -> Measured {
        Measured {
            label: label.to_string(),
            run: 1,
            bundle: Some("com.acme.callapp".to_string()),
            join_to_input_ms: Some(2000),
            mute: MuteResult::Keeps,
            leave: ReleaseResult::After(3000),
            close: ReleaseResult::NotMeasured,
            mute_out: Some((20, 20)),
            is_lingering: Some(false),
            others: Vec::new(),
            is_ambiguous: false,
        }
    }

    #[test]
    fn it_promises_nothing_for_an_ambiguous_run() {
        let mut item = run("zoom");
        item.is_ambiguous = true;
        item.others = vec!["com.acme.dictate".to_string()];
        item.mute = MuteResult::Releases(2000);
        let promise = promise_of(&item);
        assert!(!promise.is_offer);
        assert!(!promise.is_mute_follow);
        assert!(!promise.is_auto_end);
        let text = render_verdict(&[item], &[&APPS[2]], &[]);
        assert!(text.contains("com.acme.callapp (ambiguous) | com.acme.dictate |"));
    }

    #[test]
    fn it_promises_everything_a_clean_app_measured() {
        let promise = promise_of(&run("zoom"));
        assert!(promise.is_offer);
        assert!(!promise.is_mute_follow);
        assert!(promise.is_auto_end);
    }

    #[test]
    fn it_follows_mute_only_when_the_mic_is_released() {
        let mut item = run("meet");
        item.mute = MuteResult::Releases(2000);
        assert!(promise_of(&item).is_mute_follow);
    }

    #[test]
    fn it_gives_no_auto_end_when_output_idles_in_remote_silence() {
        let mut item = run("slack");
        item.mute_out = Some((4, 20));
        let promise = promise_of(&item);
        assert!(promise.is_offer);
        assert!(!promise.is_auto_end);
    }

    #[test]
    fn it_gives_no_auto_end_for_a_lingering_mic_or_a_slow_leave() {
        let mut lingering = run("zoom");
        lingering.is_lingering = Some(true);
        assert!(!promise_of(&lingering).is_auto_end);
        let mut slow = run("zoom");
        slow.leave = ReleaseResult::After(16_000);
        assert!(!promise_of(&slow).is_auto_end);
        let mut unknown = run("zoom");
        unknown.is_lingering = None;
        assert!(!promise_of(&unknown).is_auto_end);
    }

    #[test]
    fn it_promises_nothing_without_input() {
        let mut item = run("zoom");
        item.bundle = None;
        let promise = promise_of(&item);
        assert!(!promise.is_offer);
        assert!(!promise.is_auto_end);
    }

    #[test]
    fn it_lists_a_skipped_or_missing_app_as_not_measured() {
        let apps = vec![&APPS[0], &APPS[2], &APPS[3]];
        let skipped = vec![&APPS[3]];
        let text = render_verdict(&[run("zoom"), run("discord")], &apps, &skipped);
        assert!(text.contains("| meet | not measured"));
        assert!(text.contains("| discord | not measured"));
        assert!(text.contains(
            "| zoom | com.acme.callapp | none | 2.0 s | yes | 3.0 s | no | yes | no | yes |"
        ));
    }
}
