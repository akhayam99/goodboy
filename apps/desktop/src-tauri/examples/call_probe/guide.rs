use crate::summary::{Event, Mark};

pub const CUE_WAIT_MS: u64 = 12_000;
pub const WATCH_MS: u64 = 30_000;

pub struct AppSpec {
    pub key: &'static str,
    pub name: &'static str,
    pub setup: &'static str,
}

pub const APPS: [AppSpec; 4] = [
    AppSpec {
        key: "meet",
        name: "Google Meet in Chrome",
        setup: "open a new meeting in Chrome, alone",
    },
    AppSpec {
        key: "slack",
        name: "a Slack huddle",
        setup: "start a huddle in your own direct message",
    },
    AppSpec {
        key: "zoom",
        name: "Zoom",
        setup: "start a new meeting, alone",
    },
    AppSpec {
        key: "discord",
        name: "Discord",
        setup: "join an empty voice channel",
    },
];

struct Step {
    event: Event,
    cue: &'static str,
    window_ms: u64,
}

const STEPS: [Step; 4] = [
    Step {
        event: Event::Join,
        cue: "join",
        window_ms: 20_000,
    },
    Step {
        event: Event::Mute,
        cue: "mute",
        window_ms: 20_000,
    },
    Step {
        event: Event::Unmute,
        cue: "unmute",
        window_ms: 20_000,
    },
    Step {
        event: Event::Leave,
        cue: "leave",
        window_ms: 15_000,
    },
];

pub struct Typed {
    pub at_ms: u64,
    pub text: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Action {
    Say(String),
    Print(String),
    Mark(Mark),
    Done,
}

enum Phase {
    Start,
    Intro {
        app: usize,
        is_announced: bool,
        is_ready: bool,
        not_before_ms: u64,
    },
    Cue {
        app: usize,
        step: usize,
        cued_at: u64,
    },
    Window {
        app: usize,
        step: usize,
        until_ms: u64,
    },
    Finishing {
        until_ms: u64,
    },
    Finished,
}

pub struct Guide {
    apps: Vec<&'static AppSpec>,
    phase: Phase,
    skipped: Vec<&'static AppSpec>,
}

impl Guide {
    pub fn new(apps: Vec<&'static AppSpec>) -> Self {
        Guide {
            apps,
            phase: Phase::Start,
            skipped: Vec::new(),
        }
    }

    pub fn apps(&self) -> &[&'static AppSpec] {
        &self.apps
    }

    pub fn skipped(&self) -> &[&'static AppSpec] {
        &self.skipped
    }

    fn after(&self, app: usize, not_before_ms: u64) -> Phase {
        if app + 1 < self.apps.len() {
            return Phase::Intro {
                app: app + 1,
                is_announced: false,
                is_ready: false,
                not_before_ms,
            };
        }
        Phase::Finishing {
            until_ms: not_before_ms,
        }
    }

    pub fn advance(&mut self, now_ms: u64, typed: Option<&Typed>) -> Vec<Action> {
        let mut actions = Vec::new();
        let phase = std::mem::replace(&mut self.phase, Phase::Finished);
        self.phase = match phase {
            Phase::Start => {
                if self.apps.is_empty() {
                    actions.push(Action::Done);
                    Phase::Finished
                } else {
                    Phase::Intro {
                        app: 0,
                        is_announced: false,
                        is_ready: false,
                        not_before_ms: now_ms,
                    }
                }
            }
            Phase::Intro {
                app,
                is_announced,
                mut is_ready,
                not_before_ms,
            } => {
                let spec = self.apps[app];
                if !is_announced {
                    let lead = if app == 0 {
                        "guided probe. do what I say, then press enter as you click. "
                    } else {
                        "hands off, watching for a lingering mic. "
                    };
                    actions.push(Action::Say(format!(
                        "{lead}next, {}. {}. press enter when ready, or type s and enter to skip.",
                        spec.name, spec.setup
                    )));
                }
                let skip = typed.is_some_and(|line| line.text.trim().eq_ignore_ascii_case("s"));
                if skip {
                    self.skipped.push(spec);
                    actions.push(Action::Print(format!("skipped {}", spec.key)));
                    self.phase = self.after(app, not_before_ms);
                    return actions;
                }
                if typed.is_some() && !is_ready {
                    is_ready = true;
                    if now_ms < not_before_ms {
                        actions.push(Action::Print(format!(
                            "still watching the last call for a lingering mic, {} s left",
                            (not_before_ms - now_ms).div_ceil(1000)
                        )));
                    }
                }
                if is_ready && now_ms >= not_before_ms {
                    actions.push(Action::Say(STEPS[0].cue.to_string()));
                    Phase::Cue {
                        app,
                        step: 0,
                        cued_at: now_ms,
                    }
                } else {
                    Phase::Intro {
                        app,
                        is_announced: true,
                        is_ready,
                        not_before_ms,
                    }
                }
            }
            Phase::Cue { app, step, cued_at } => {
                let timed_out = now_ms >= cued_at + CUE_WAIT_MS;
                if typed.is_none() && !timed_out {
                    Phase::Cue { app, step, cued_at }
                } else {
                    let at_ms = typed.map_or(cued_at, |line| line.at_ms);
                    if typed.is_none() {
                        actions.push(Action::Print(format!(
                            "no enter for {}, the cue time is used",
                            STEPS[step].cue
                        )));
                    }
                    actions.push(Action::Mark(Mark {
                        at_ms,
                        label: self.apps[app].key.to_string(),
                        event: STEPS[step].event,
                    }));
                    Phase::Window {
                        app,
                        step,
                        until_ms: at_ms + STEPS[step].window_ms,
                    }
                }
            }
            Phase::Window {
                app,
                step,
                until_ms,
            } => {
                if now_ms < until_ms {
                    Phase::Window {
                        app,
                        step,
                        until_ms,
                    }
                } else if step + 1 < STEPS.len() {
                    actions.push(Action::Say(STEPS[step + 1].cue.to_string()));
                    Phase::Cue {
                        app,
                        step: step + 1,
                        cued_at: now_ms,
                    }
                } else {
                    if app + 1 >= self.apps.len() {
                        actions.push(Action::Say(
                            "hands off, watching for a lingering mic.".to_string(),
                        ));
                    }
                    self.after(app, until_ms + WATCH_MS)
                }
            }
            Phase::Finishing { until_ms } => {
                if now_ms >= until_ms {
                    actions.push(Action::Done);
                    Phase::Finished
                } else {
                    Phase::Finishing { until_ms }
                }
            }
            Phase::Finished => Phase::Finished,
        };
        actions
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn enter(at_ms: u64) -> Typed {
        Typed {
            at_ms,
            text: String::new(),
        }
    }

    fn marks_of(actions: &[Action]) -> Vec<(String, Event, u64)> {
        actions
            .iter()
            .filter_map(|action| match action {
                Action::Mark(mark) => Some((mark.label.clone(), mark.event, mark.at_ms)),
                _ => None,
            })
            .collect()
    }

    fn drive(guide: &mut Guide, script: &[(u64, Option<Typed>)], until_ms: u64) -> Vec<Action> {
        let mut all = Vec::new();
        let mut index = 0;
        let mut now_ms = 0;
        while now_ms <= until_ms {
            let typed = match script.get(index) {
                Some((at_ms, line)) if *at_ms <= now_ms => {
                    index += 1;
                    line.as_ref()
                }
                _ => None,
            };
            all.extend(guide.advance(now_ms, typed));
            now_ms += 500;
        }
        all
    }

    #[test]
    fn it_runs_one_app_loop_cue_by_cue() {
        let mut guide = Guide::new(vec![&APPS[2]]);
        let script = vec![
            (1_000, Some(enter(1_000))),
            (3_000, Some(enter(3_000))),
            (25_000, Some(enter(25_000))),
            (45_000, Some(enter(45_000))),
            (65_000, Some(enter(65_000))),
        ];
        let actions = drive(&mut guide, &script, 120_000);
        assert_eq!(
            marks_of(&actions),
            vec![
                ("zoom".to_string(), Event::Join, 3_000),
                ("zoom".to_string(), Event::Mute, 25_000),
                ("zoom".to_string(), Event::Unmute, 45_000),
                ("zoom".to_string(), Event::Leave, 65_000),
            ]
        );
        assert!(actions.contains(&Action::Done));
    }

    #[test]
    fn it_ends_a_loop_after_the_leave_window_and_the_watch() {
        let mut guide = Guide::new(vec![&APPS[2]]);
        let script = vec![
            (1_000, Some(enter(1_000))),
            (2_000, Some(enter(2_000))),
            (22_000, Some(enter(22_000))),
            (42_000, Some(enter(42_000))),
            (62_000, Some(enter(62_000))),
        ];
        let early = drive(&mut guide, &script, 62_000 + 15_000 + WATCH_MS - 500);
        assert!(!early.contains(&Action::Done));
        let late = guide.advance(62_000 + 15_000 + WATCH_MS, None);
        assert!(late.contains(&Action::Done));
    }

    #[test]
    fn it_uses_the_cue_time_when_no_enter_comes() {
        let mut guide = Guide::new(vec![&APPS[0]]);
        let script = vec![(500, Some(enter(500)))];
        let actions = drive(&mut guide, &script, 1_000 + CUE_WAIT_MS + 1_000);
        let marks = marks_of(&actions);
        assert_eq!(marks.len(), 1);
        assert_eq!(marks[0].1, Event::Join);
        assert!(actions
            .iter()
            .any(|action| matches!(action, Action::Print(text) if text.contains("no enter"))));
    }

    #[test]
    fn it_skips_an_app_and_lists_it() {
        let mut guide = Guide::new(vec![&APPS[3]]);
        let script = vec![(
            500,
            Some(Typed {
                at_ms: 500,
                text: " S ".to_string(),
            }),
        )];
        let actions = drive(&mut guide, &script, 2_000);
        assert!(marks_of(&actions).is_empty());
        assert!(actions.contains(&Action::Done));
        assert_eq!(guide.skipped().len(), 1);
        assert_eq!(guide.skipped()[0].key, "discord");
    }

    #[test]
    fn it_holds_the_next_app_until_the_watch_is_over() {
        let mut guide = Guide::new(vec![&APPS[0], &APPS[1]]);
        let script = vec![
            (1_000, Some(enter(1_000))),
            (1_500, Some(enter(1_500))),
            (21_500, Some(enter(21_500))),
            (41_500, Some(enter(41_500))),
            (61_500, Some(enter(61_500))),
            (80_000, Some(enter(80_000))),
            (107_000, Some(enter(107_000))),
        ];
        let actions = drive(&mut guide, &script, 108_000);
        let marks = marks_of(&actions);
        let slack_join = marks
            .iter()
            .find(|mark| mark.0 == "slack")
            .expect("slack join");
        assert_eq!(slack_join.1, Event::Join);
        assert_eq!(slack_join.2, 107_000);
        assert!(actions.iter().any(
            |action| matches!(action, Action::Print(text) if text.contains("still watching"))
        ));
    }

    #[test]
    fn it_finishes_at_once_with_no_apps() {
        let mut guide = Guide::new(Vec::new());
        assert_eq!(guide.advance(0, None), vec![Action::Done]);
    }
}
