#![cfg_attr(not(target_os = "macos"), allow(dead_code))]

pub(crate) const FN_FLAG: usize = 1 << 23;
const SHIFT_FLAG: usize = 1 << 17;
const CONTROL_FLAG: usize = 1 << 18;
const OPTION_FLAG: usize = 1 << 19;
const COMMAND_FLAG: usize = 1 << 20;
const OTHER_MODIFIERS: usize = SHIFT_FLAG | CONTROL_FLAG | OPTION_FLAG | COMMAND_FLAG;

pub(crate) const MAX_HOLD_MS: u64 = 120_000;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Input {
    Flags { flags: usize, at_ms: u64 },
    KeyDown,
    FocusLost,
    FocusGained { flags: usize },
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Phase {
    Down,
    Up,
    Broken,
}

pub(crate) struct FnHold {
    is_fn_down: bool,
    held_since_ms: Option<u64>,
}

impl FnHold {
    pub(crate) fn new(initial_flags: usize) -> Self {
        Self {
            is_fn_down: initial_flags & FN_FLAG != 0,
            held_since_ms: None,
        }
    }

    pub(crate) fn step(&mut self, input: Input) -> Option<Phase> {
        match input {
            Input::Flags { flags, at_ms } => self.on_flags(flags, at_ms),
            Input::KeyDown => self.end_hold(),
            Input::FocusLost => self.end_hold(),
            Input::FocusGained { flags } => {
                self.is_fn_down = flags & FN_FLAG != 0;
                None
            }
        }
    }

    fn end_hold(&mut self) -> Option<Phase> {
        self.held_since_ms.take().map(|_| Phase::Broken)
    }

    fn on_flags(&mut self, flags: usize, at_ms: u64) -> Option<Phase> {
        let is_fn_now = flags & FN_FLAG != 0;
        let is_alone = flags & OTHER_MODIFIERS == 0;
        let was_down = self.is_fn_down;
        self.is_fn_down = is_fn_now;
        let Some(since) = self.held_since_ms else {
            if is_fn_now && !was_down && is_alone {
                self.held_since_ms = Some(at_ms);
                return Some(Phase::Down);
            }
            return None;
        };
        if !is_fn_now {
            self.held_since_ms = None;
            if at_ms.saturating_sub(since) > MAX_HOLD_MS {
                return Some(Phase::Broken);
            }
            return Some(Phase::Up);
        }
        if !is_alone || at_ms.saturating_sub(since) > MAX_HOLD_MS {
            self.held_since_ms = None;
            return Some(Phase::Broken);
        }
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn flags(flags: usize, at_ms: u64) -> Input {
        Input::Flags { flags, at_ms }
    }

    #[test]
    fn fn_alone_starts_a_hold_and_its_release_ends_it() {
        let mut hold = FnHold::new(0);
        assert_eq!(hold.step(flags(FN_FLAG, 0)), Some(Phase::Down));
        assert_eq!(hold.step(flags(0, 900)), Some(Phase::Up));
        assert_eq!(hold.step(flags(0, 950)), None);
    }

    #[test]
    fn fn_then_an_arrow_breaks_the_hold_and_the_release_after_it_says_nothing() {
        let mut hold = FnHold::new(0);
        assert_eq!(hold.step(flags(FN_FLAG, 0)), Some(Phase::Down));
        assert_eq!(hold.step(Input::KeyDown), Some(Phase::Broken));
        assert_eq!(hold.step(flags(0, 400)), None);
    }

    #[test]
    fn fn_with_shift_pressed_after_breaks_the_hold() {
        let mut hold = FnHold::new(0);
        assert_eq!(hold.step(flags(FN_FLAG, 0)), Some(Phase::Down));
        assert_eq!(
            hold.step(flags(FN_FLAG | SHIFT_FLAG, 100)),
            Some(Phase::Broken)
        );
        assert_eq!(hold.step(flags(FN_FLAG, 200)), None);
        assert_eq!(hold.step(flags(0, 300)), None);
    }

    #[test]
    fn fn_pressed_while_shift_is_down_never_starts_a_hold() {
        let mut hold = FnHold::new(0);
        assert_eq!(hold.step(flags(SHIFT_FLAG, 0)), None);
        assert_eq!(hold.step(flags(SHIFT_FLAG | FN_FLAG, 50)), None);
        assert_eq!(hold.step(flags(FN_FLAG, 100)), None);
        assert_eq!(hold.step(flags(0, 200)), None);
    }

    #[test]
    fn fn_released_while_the_window_loses_focus_ends_the_hold_and_sends_no_release() {
        let mut hold = FnHold::new(0);
        assert_eq!(hold.step(flags(FN_FLAG, 0)), Some(Phase::Down));
        assert_eq!(hold.step(Input::FocusLost), Some(Phase::Broken));
        assert_eq!(hold.step(flags(0, 5_000)), None);
        assert_eq!(hold.step(flags(FN_FLAG, 6_000)), Some(Phase::Down));
    }

    #[test]
    fn fn_still_held_when_the_window_comes_back_does_not_start_a_new_hold() {
        let mut hold = FnHold::new(0);
        assert_eq!(hold.step(flags(FN_FLAG, 0)), Some(Phase::Down));
        assert_eq!(hold.step(Input::FocusLost), Some(Phase::Broken));
        assert_eq!(hold.step(flags(FN_FLAG | SHIFT_FLAG, 5_000)), None);
        assert_eq!(hold.step(flags(FN_FLAG, 5_100)), None);
        assert_eq!(hold.step(flags(0, 5_200)), None);
    }

    #[test]
    fn a_focus_loss_with_no_hold_sends_nothing() {
        let mut hold = FnHold::new(0);
        assert_eq!(hold.step(Input::FocusLost), None);
    }

    #[test]
    fn the_first_hold_after_another_app_was_in_front_starts() {
        let mut hold = FnHold::new(0);
        assert_eq!(hold.step(Input::FocusLost), None);
        assert_eq!(hold.step(flags(FN_FLAG, 5_000)), Some(Phase::Down));
        assert_eq!(hold.step(flags(0, 6_000)), Some(Phase::Up));
    }

    #[test]
    fn fn_released_in_another_app_leaves_the_next_hold_free() {
        let mut hold = FnHold::new(0);
        assert_eq!(hold.step(flags(FN_FLAG, 0)), Some(Phase::Down));
        assert_eq!(hold.step(Input::FocusLost), Some(Phase::Broken));
        assert_eq!(hold.step(Input::FocusGained { flags: 0 }), None);
        assert_eq!(hold.step(flags(FN_FLAG, 6_000)), Some(Phase::Down));
    }

    #[test]
    fn fn_pressed_in_another_app_starts_nothing_when_the_window_comes_back() {
        let mut hold = FnHold::new(0);
        assert_eq!(hold.step(Input::FocusLost), None);
        assert_eq!(hold.step(Input::FocusGained { flags: FN_FLAG }), None);
        assert_eq!(hold.step(flags(FN_FLAG | 1 << 16, 100)), None);
        assert_eq!(hold.step(flags(0, 200)), None);
        assert_eq!(hold.step(flags(FN_FLAG, 300)), Some(Phase::Down));
    }

    #[test]
    fn fn_held_at_launch_starts_no_hold_until_it_is_released_and_pressed_again() {
        let mut hold = FnHold::new(FN_FLAG);
        assert_eq!(hold.step(flags(FN_FLAG | SHIFT_FLAG, 0)), None);
        assert_eq!(hold.step(flags(FN_FLAG, 100)), None);
        assert_eq!(hold.step(flags(0, 200)), None);
        assert_eq!(hold.step(flags(FN_FLAG, 300)), Some(Phase::Down));
    }

    #[test]
    fn a_stuck_fn_after_sleep_ends_when_the_next_event_arrives_too_late() {
        let mut hold = FnHold::new(0);
        assert_eq!(hold.step(flags(FN_FLAG, 0)), Some(Phase::Down));
        assert_eq!(
            hold.step(flags(FN_FLAG | 1 << 16, MAX_HOLD_MS + 1)),
            Some(Phase::Broken)
        );
        assert_eq!(hold.step(flags(0, MAX_HOLD_MS + 2)), None);
    }

    #[test]
    fn a_release_that_arrives_after_sleep_is_a_broken_hold() {
        let mut hold = FnHold::new(0);
        assert_eq!(hold.step(flags(FN_FLAG, 0)), Some(Phase::Down));
        assert_eq!(hold.step(flags(0, MAX_HOLD_MS + 1)), Some(Phase::Broken));
    }

    #[test]
    fn caps_lock_does_not_break_a_hold() {
        let mut hold = FnHold::new(0);
        assert_eq!(hold.step(flags(FN_FLAG, 0)), Some(Phase::Down));
        assert_eq!(hold.step(flags(FN_FLAG | 1 << 16, 100)), None);
        assert_eq!(hold.step(flags(1 << 16, 200)), Some(Phase::Up));
    }

    #[test]
    fn a_second_press_after_a_clean_release_is_a_new_hold() {
        let mut hold = FnHold::new(0);
        assert_eq!(hold.step(flags(FN_FLAG, 0)), Some(Phase::Down));
        assert_eq!(hold.step(flags(0, 500)), Some(Phase::Up));
        assert_eq!(hold.step(flags(FN_FLAG, 800)), Some(Phase::Down));
    }
}
