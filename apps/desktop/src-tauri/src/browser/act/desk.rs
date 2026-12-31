use super::facts::{FieldRead, Verb};
use super::files::Plan;
use super::step::StepNow;
use super::wire::{ActView, Ask, AskEnd, LastAct};
use crate::query_bridge::TurnId;

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct Planned {
    pub(crate) generation: u64,
    pub(crate) turn: Option<TurnId>,
    pub(crate) verb: Verb,
    pub(crate) reference: String,
    pub(crate) bound: String,
    pub(crate) text: Option<String>,
    pub(crate) unasked: usize,
    pub(crate) option: Option<String>,
    pub(crate) to: Option<String>,
    pub(crate) label: String,
    pub(crate) run_id: Option<String>,
    pub(crate) step: StepNow,
    pub(crate) is_save: bool,
    pub(crate) covered_by: Option<String>,
    pub(crate) loses_text: bool,
    pub(crate) widens_save: bool,
    pub(crate) files: Option<Plan>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct Done {
    pub(crate) title: String,
    pub(crate) path: String,
    pub(crate) is_changed: bool,
    pub(crate) field: Option<FieldRead>,
    pub(crate) is_unread: bool,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) enum Resolution {
    Done(Done),
    Refused,
    Ended,
    Away,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) enum Stage {
    Waiting,
    Pressing,
    Resolved(Resolution),
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct Pending {
    pub(crate) id: String,
    pub(crate) stage: Stage,
    pub(crate) planned: Planned,
}

#[derive(Debug, PartialEq, Eq)]
pub(crate) enum DeskRefusal {
    Busy,
    Gone,
    TurnEnded,
    Away,
}

#[derive(Debug, PartialEq, Eq)]
pub(crate) enum Watched {
    Waiting,
    Resolved(Resolution),
    Gone,
}

pub(crate) struct Opened {
    pub(crate) ask: Ask,
    pub(crate) planned: Planned,
}

pub(crate) struct DeskRef<'a> {
    pub(crate) generation: u64,
    pub(crate) view: &'a mut ActView,
    pub(crate) pending: &'a mut Option<Pending>,
}

pub(crate) fn is_open(pending: &Option<Pending>) -> bool {
    pending
        .as_ref()
        .is_some_and(|pending| !matches!(pending.stage, Stage::Resolved(_)))
}

impl Planned {
    pub(crate) fn is_as_asked(&self) -> bool {
        self.covered_by.is_some()
            || self
                .files
                .as_ref()
                .is_some_and(|plan| plan.covered_by.is_some())
    }

    pub(crate) fn is_turn_over(&self) -> bool {
        self.turn.is_some_and(|turn| !turn.is_live())
    }
}

impl DeskRef<'_> {
    pub(crate) fn is_busy(&self) -> bool {
        is_open(self.pending)
    }

    pub(crate) fn open(&mut self, opened: Opened) -> Result<(), DeskRefusal> {
        if opened.planned.generation != self.generation {
            return Err(DeskRefusal::Gone);
        }
        if opened.planned.is_turn_over() {
            return Err(DeskRefusal::TurnEnded);
        }
        if self.view.is_away {
            return Err(DeskRefusal::Away);
        }
        if self.is_busy() {
            return Err(DeskRefusal::Busy);
        }
        *self.pending = Some(Pending {
            id: opened.ask.id.clone(),
            stage: Stage::Waiting,
            planned: opened.planned,
        });
        self.view.ask = Some(opened.ask);
        self.view.ask_end = None;
        Ok(())
    }

    pub(crate) fn answer(
        &mut self,
        ask_id: &str,
        is_allowed: bool,
    ) -> Result<Option<Planned>, DeskRefusal> {
        let pending = self
            .pending
            .as_mut()
            .filter(|pending| pending.id == ask_id && pending.stage == Stage::Waiting)
            .ok_or(DeskRefusal::Gone)?;
        if pending.planned.is_turn_over() {
            self.drop_for_ended_turn();
            return Err(DeskRefusal::TurnEnded);
        }
        self.view.ask = None;
        if !is_allowed {
            pending.stage = Stage::Resolved(Resolution::Refused);
            return Ok(None);
        }
        pending.stage = Stage::Pressing;
        Ok(Some(pending.planned.clone()))
    }

    pub(crate) fn resolve(&mut self, ask_id: &str, resolution: Resolution) {
        if let Some(pending) = self
            .pending
            .as_mut()
            .filter(|pending| pending.id == ask_id && !matches!(pending.stage, Stage::Resolved(_)))
        {
            pending.stage = Stage::Resolved(resolution);
            self.view.ask = None;
        }
    }

    pub(crate) fn watch(&mut self, ask_id: &str) -> Watched {
        let Some(pending) = self.pending.as_ref().filter(|pending| pending.id == ask_id) else {
            return Watched::Gone;
        };
        match pending.stage.clone() {
            Stage::Waiting | Stage::Pressing => Watched::Waiting,
            Stage::Resolved(resolution) => {
                *self.pending = None;
                Watched::Resolved(resolution)
            }
        }
    }

    pub(crate) fn note_act(&mut self, act: LastAct) {
        self.view.last_act = Some(act);
        self.view.ask_end = None;
    }

    pub(crate) fn end_ask(&mut self) -> bool {
        let Some(pending) = self
            .pending
            .as_mut()
            .filter(|pending| pending.stage == Stage::Waiting)
        else {
            return false;
        };
        pending.stage = Stage::Resolved(Resolution::Ended);
        self.view.ask = None;
        true
    }

    pub(crate) fn navigated(&mut self) -> bool {
        let was_asking = self.end_ask();
        let was_at_sign_in = self.view.is_at_sign_in;
        self.view.is_at_sign_in = false;
        was_asking || was_at_sign_in
    }

    pub(crate) fn note_end(&mut self, end: AskEnd) {
        self.view.ask_end = Some(end);
    }

    pub(crate) fn end_for_turn(&mut self, pid: u32) -> bool {
        let is_theirs = self.pending.as_ref().is_some_and(|pending| {
            pending.stage == Stage::Waiting
                && pending.planned.turn.is_some_and(|turn| turn.pid() == pid)
        });
        if !is_theirs {
            return false;
        }
        self.drop_for_ended_turn();
        true
    }

    fn drop_for_ended_turn(&mut self) {
        *self.pending = None;
        self.view.ask = None;
        self.view.ask_end = Some(AskEnd::TurnEnded);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::browser::act::step::read_step;
    use crate::query_bridge::TurnProcess;

    fn planned() -> Planned {
        Planned {
            generation: 1,
            turn: None,
            verb: Verb::Click,
            reference: "e4".into(),
            bound: "{}".into(),
            text: None,
            unasked: 0,
            option: None,
            to: None,
            label: "Send invoice".into(),
            run_id: Some("run-7".into()),
            step: read_step("st-1".into(), 5),
            is_save: false,
            covered_by: None,
            loses_text: false,
            widens_save: false,
            files: None,
        }
    }

    fn opened(id: &str) -> Opened {
        Opened {
            ask: Ask {
                id: id.into(),
                kind: Verb::Click,
                label: "Send invoice".into(),
                text: None,
                asked_at: 5,
                also: None,
                to: None,
                fields: vec![],
                more_fields: 0,
                is_replacing: false,
            },
            planned: planned(),
        }
    }

    struct Held {
        view: ActView,
        pending: Option<Pending>,
    }

    impl Held {
        fn new() -> Self {
            Self {
                view: ActView::fresh(),
                pending: None,
            }
        }

        fn desk(&mut self) -> DeskRef<'_> {
            DeskRef {
                generation: 1,
                view: &mut self.view,
                pending: &mut self.pending,
            }
        }
    }

    #[test]
    fn shows_an_ask_on_the_line_and_refuses_a_second_one() {
        let mut held = Held::new();

        held.desk().open(opened("a1")).expect("opens");

        assert_eq!(
            held.view.ask.as_ref().map(|ask| ask.id.as_str()),
            Some("a1")
        );
        assert_eq!(held.desk().open(opened("a2")), Err(DeskRefusal::Busy));
        assert_eq!(
            held.view.ask.as_ref().map(|ask| ask.id.as_str()),
            Some("a1")
        );
    }

    #[test]
    fn a_yes_hands_the_plan_back_once_and_takes_the_ask_off_the_line() {
        let mut held = Held::new();
        held.desk().open(opened("a1")).expect("opens");

        let plan = held.desk().answer("a1", true).expect("answers");

        assert_eq!(plan, Some(planned()));
        assert_eq!(held.view.ask, None);
        assert_eq!(held.desk().answer("a1", true), Err(DeskRefusal::Gone));
        assert_eq!(held.desk().watch("a1"), Watched::Waiting);
    }

    #[test]
    fn a_no_presses_nothing_and_the_waiter_hears_refused_once() {
        let mut held = Held::new();
        held.desk().open(opened("a1")).expect("opens");

        assert_eq!(held.desk().answer("a1", false), Ok(None));

        assert_eq!(
            held.desk().watch("a1"),
            Watched::Resolved(Resolution::Refused)
        );
        assert_eq!(held.desk().watch("a1"), Watched::Gone);
    }

    #[test]
    fn an_old_or_unknown_ask_is_gone() {
        let mut held = Held::new();

        assert_eq!(held.desk().answer("a1", true), Err(DeskRefusal::Gone));
        held.desk().open(opened("a1")).expect("opens");
        assert_eq!(held.desk().answer("a0", true), Err(DeskRefusal::Gone));
        assert_eq!(held.desk().watch("a0"), Watched::Gone);
    }

    #[test]
    fn the_press_result_reaches_the_waiter() {
        let mut held = Held::new();
        held.desk().open(opened("a1")).expect("opens");
        held.desk().answer("a1", true).expect("answers");
        let done = Done {
            title: "Orders".into(),
            path: "/orders".into(),
            is_changed: true,
            field: None,
            is_unread: false,
        };

        held.desk().resolve("a1", Resolution::Done(done.clone()));

        assert_eq!(
            held.desk().watch("a1"),
            Watched::Resolved(Resolution::Done(done))
        );
        assert!(!held.desk().is_busy());
    }

    #[test]
    fn a_navigation_ends_a_waiting_ask_and_nothing_is_pressed() {
        let mut held = Held::new();
        held.desk().open(opened("a1")).expect("opens");

        assert!(held.desk().end_ask());

        assert_eq!(held.view.ask, None);
        assert_eq!(
            held.desk().watch("a1"),
            Watched::Resolved(Resolution::Ended)
        );
        assert!(!held.desk().end_ask());
    }

    #[test]
    fn a_press_under_way_is_not_cut_by_a_navigation() {
        let mut held = Held::new();
        held.desk().open(opened("a1")).expect("opens");
        held.desk().answer("a1", true).expect("answers");

        assert!(!held.desk().end_ask());
        assert_eq!(held.desk().watch("a1"), Watched::Waiting);
    }

    #[test]
    fn a_new_ask_replaces_a_result_nobody_collected() {
        let mut held = Held::new();
        held.desk().open(opened("a1")).expect("opens");
        held.desk().answer("a1", false).expect("answers");

        held.desk().open(opened("a2")).expect("opens again");

        assert_eq!(held.desk().watch("a1"), Watched::Gone);
        assert_eq!(held.desk().watch("a2"), Watched::Waiting);
    }

    #[test]
    fn the_next_act_clears_the_turn_ended_note() {
        let mut held = Held::new();
        held.view.ask_end = Some(AskEnd::TurnEnded);

        held.desk().note_act(LastAct {
            at: 9,
            kind: Verb::Scroll,
            label: String::new(),
            text: None,
        });

        assert_eq!(held.view.ask_end, None);
        assert!(held.view.last_act.is_some());
    }

    #[test]
    fn the_next_ask_clears_the_turn_ended_note() {
        let mut held = Held::new();
        held.view.ask_end = Some(AskEnd::TurnEnded);

        held.desk().open(opened("a1")).expect("opens");

        assert_eq!(held.view.ask_end, None);
    }

    #[test]
    fn a_turn_ending_takes_its_own_waiting_ask_off_the_line_and_says_so() {
        let mut held = Held::new();
        let (turn, _process) = TurnProcess::of_test(4_200_077);
        let mut mine = opened("a1");
        mine.planned.turn = Some(turn);
        held.desk().open(mine).expect("opens");

        assert!(!held.desk().end_for_turn(4_200_078));
        assert!(held.view.ask.is_some());
        assert!(held.desk().end_for_turn(4_200_077));

        assert_eq!(held.view.ask, None);
        assert_eq!(held.view.ask_end, Some(AskEnd::TurnEnded));
        assert_eq!(held.desk().watch("a1"), Watched::Gone);
    }

    #[test]
    fn a_turn_ending_leaves_a_press_under_way_alone() {
        let mut held = Held::new();
        let (turn, _process) = TurnProcess::of_test(4_200_079);
        let mut mine = opened("a1");
        mine.planned.turn = Some(turn);
        held.desk().open(mine).expect("opens");
        held.desk().answer("a1", true).expect("answers");

        assert!(!held.desk().end_for_turn(4_200_079));
    }

    #[test]
    fn an_ask_read_under_another_lend_or_by_a_turn_that_is_over_never_opens() {
        let mut held = Held::new();
        let mut old = opened("a1");
        old.planned.generation = 0;
        let mut late = opened("a2");
        late.planned.turn = Some(TurnId::of_test(4_200_080));

        assert_eq!(held.desk().open(old), Err(DeskRefusal::Gone));
        assert_eq!(held.desk().open(late), Err(DeskRefusal::TurnEnded));

        assert_eq!(held.view.ask, None);
        assert_eq!(held.pending, None);
    }

    #[test]
    fn an_ask_of_a_turn_that_never_registered_is_not_ended_by_a_turn_ending() {
        let mut held = Held::new();
        held.desk().open(opened("a1")).expect("opens");

        assert!(!held.desk().end_for_turn(4242));
        assert_eq!(held.view.ask_end, None);
        assert!(held.view.ask.is_some());
    }
}
