use crate::summary::{Event, Mark};

pub const CUE_WAIT_MS: u64 = 12_000;
pub const WATCH_MS: u64 = 30_000;

#[derive(Debug)]
pub struct AppSpec {
    pub key: &'static str,
    pub name: &'static str,
    pub setup: &'static str,
    pub family: &'static str,
}

pub const APPS: [AppSpec; 4] = [
    AppSpec {
        key: "meet",
        name: "Google Meet in Chrome",
        setup: "open a new meeting in Chrome, alone",
        family: "com.google.Chrome",
    },
    AppSpec {
        key: "slack",
        name: "a Slack huddle",
        setup: "start a huddle in your own direct message",
        family: "com.tinyspeck.slackmacgap",
    },
    AppSpec {
        key: "zoom",
        name: "Zoom",
        setup: "start a new meeting, alone",
        family: "us.zoom.xos",
    },
    AppSpec {
        key: "discord",
        name: "Discord",
        setup: "join an empty voice channel",
        family: "com.hnc.Discord",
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
    Finishing,
    Finished,
}

pub struct Guide {
    apps: Vec<&'static AppSpec>,
    phase: Phase,
    skipped: Vec<&'static AppSpec>,
    watch_until_ms: u64,
}

impl Guide {
    pub fn new(apps: Vec<&'static AppSpec>) -> Self {
        Guide {
            apps,
            phase: Phase::Start,
            skipped: Vec::new(),
            watch_until_ms: 0,
        }
    }

    pub fn apps(&self) -> &[&'static AppSpec] {
        &self.apps
    }

    pub fn skipped(&self) -> &[&'static AppSpec] {
        &self.skipped
    }

    fn after(&self, app: usize) -> Phase {
        if app + 1 < self.apps.len() {
            return Phase::Intro {
                app: app + 1,
                is_announced: false,
            };
        }
        Phase::Finishing
    }

    fn start(&self, actions: &mut Vec<Action>) -> Phase {
        if self.apps.is_empty() {
            actions.push(Action::Done);
            return Phase::Finished;
        }
        Phase::Intro {
            app: 0,
            is_announced: false,
        }
    }

    fn intro(
        &mut self,
        position: (usize, bool),
        now_ms: u64,
        typed: Option<&Typed>,
        actions: &mut Vec<Action>,
    ) -> Phase {
        let (app, is_announced) = position;
        let spec = self.apps[app];
        if !is_announced {
            let lead = match app {
                0 => "guided probe. follow the voice, then press enter as you click. ",
                _ => "",
            };
            actions.push(Action::Say(format!(
                "{lead}next, {}. {}. press enter when ready, or type s and enter to skip.",
                spec.name, spec.setup
            )));
        }
        let Some(line) = typed else {
            return Phase::Intro {
                app,
                is_announced: true,
            };
        };
        if line.text.trim().eq_ignore_ascii_case("s") {
            self.skipped.push(spec);
            actions.push(Action::Print(format!("skipped {}", spec.key)));
            return self.after(app);
        }
        actions.push(Action::Say(STEPS[0].cue.to_string()));
        Phase::Cue {
            app,
            step: 0,
            cued_at: now_ms,
        }
    }

    fn cue(
        &self,
        position: (usize, usize, u64),
        now_ms: u64,
        typed: Option<&Typed>,
        actions: &mut Vec<Action>,
    ) -> Phase {
        let (app, step, cued_at) = position;
        let is_timed_out = now_ms >= cued_at + CUE_WAIT_MS;
        if typed.is_none() && !is_timed_out {
            return Phase::Cue { app, step, cued_at };
        }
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

    fn window(
        &mut self,
        position: (usize, usize, u64),
        now_ms: u64,
        actions: &mut Vec<Action>,
    ) -> Phase {
        let (app, step, until_ms) = position;
        if now_ms < until_ms {
            return Phase::Window {
                app,
                step,
                until_ms,
            };
        }
        if step + 1 < STEPS.len() {
            actions.push(Action::Say(STEPS[step + 1].cue.to_string()));
            return Phase::Cue {
                app,
                step: step + 1,
                cued_at: now_ms,
            };
        }
        if app + 1 >= self.apps.len() {
            actions.push(Action::Say(
                "hands off, watching for a lingering mic.".to_string(),
            ));
        }
        self.watch_until_ms = until_ms + WATCH_MS;
        self.after(app)
    }

    fn finishing(&self, now_ms: u64, actions: &mut Vec<Action>) -> Phase {
        if now_ms < self.watch_until_ms {
            return Phase::Finishing;
        }
        actions.push(Action::Done);
        Phase::Finished
    }

    pub fn advance(&mut self, now_ms: u64, typed: Option<&Typed>) -> Vec<Action> {
        let mut actions = Vec::new();
        let phase = std::mem::replace(&mut self.phase, Phase::Finished);
        self.phase = match phase {
            Phase::Start => self.start(&mut actions),
            Phase::Intro { app, is_announced } => {
                self.intro((app, is_announced), now_ms, typed, &mut actions)
            }
            Phase::Cue { app, step, cued_at } => {
                self.cue((app, step, cued_at), now_ms, typed, &mut actions)
            }
            Phase::Window {
                app,
                step,
                until_ms,
            } => self.window((app, step, until_ms), now_ms, &mut actions),
            Phase::Finishing => self.finishing(now_ms, &mut actions),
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
            (24_000, Some(enter(24_000))),
            (45_000, Some(enter(45_000))),
            (66_000, Some(enter(66_000))),
        ];
        let actions = drive(&mut guide, &script, 120_000);
        assert_eq!(
            marks_of(&actions),
            vec![
                ("zoom".to_string(), Event::Join, 3_000),
                ("zoom".to_string(), Event::Mute, 24_000),
                ("zoom".to_string(), Event::Unmute, 45_000),
                ("zoom".to_string(), Event::Leave, 66_000),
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
            (23_000, Some(enter(23_000))),
            (44_000, Some(enter(44_000))),
            (65_000, Some(enter(65_000))),
        ];
        let leave_window_end = 65_000 + 15_000;
        let early = drive(&mut guide, &script, leave_window_end + WATCH_MS - 500);
        assert!(!early.contains(&Action::Done));
        let late = guide.advance(leave_window_end + WATCH_MS, None);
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
        assert_eq!(marks[0].2, 500);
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
    fn it_starts_the_next_app_while_the_last_one_is_watched() {
        let mut guide = Guide::new(vec![&APPS[0], &APPS[1]]);
        let script = vec![
            (1_000, Some(enter(1_000))),
            (1_500, Some(enter(1_500))),
            (22_000, Some(enter(22_000))),
            (43_000, Some(enter(43_000))),
            (64_000, Some(enter(64_000))),
            (79_500, Some(enter(79_500))),
            (80_000, Some(enter(80_000))),
        ];
        let meet_watch_end = 64_000 + 15_000 + WATCH_MS;
        let actions = drive(&mut guide, &script, meet_watch_end - 500);
        let marks = marks_of(&actions);
        let slack_join = marks
            .iter()
            .find(|mark| mark.0 == "slack")
            .expect("slack join");
        assert_eq!(slack_join.1, Event::Join);
        assert_eq!(slack_join.2, 80_000);
        assert!(slack_join.2 < meet_watch_end);
    }

    #[test]
    fn it_waits_for_the_last_watch_when_the_last_app_is_skipped() {
        let mut guide = Guide::new(vec![&APPS[0], &APPS[1]]);
        let script = vec![
            (1_000, Some(enter(1_000))),
            (1_500, Some(enter(1_500))),
            (22_000, Some(enter(22_000))),
            (43_000, Some(enter(43_000))),
            (64_000, Some(enter(64_000))),
            (
                80_000,
                Some(Typed {
                    at_ms: 80_000,
                    text: "s".to_string(),
                }),
            ),
        ];
        let meet_watch_end = 64_000 + 15_000 + WATCH_MS;
        let early = drive(&mut guide, &script, meet_watch_end - 500);
        assert!(!early.contains(&Action::Done));
        assert!(guide.advance(meet_watch_end, None).contains(&Action::Done));
    }

    #[test]
    fn it_finishes_at_once_with_no_apps() {
        let mut guide = Guide::new(Vec::new());
        assert_eq!(guide.advance(0, None), vec![Action::Done]);
    }
}
