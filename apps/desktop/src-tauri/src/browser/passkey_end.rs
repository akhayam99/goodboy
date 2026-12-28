use std::sync::{Condvar, Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use crate::util::lock_or_recover;

type Hook = Box<dyn FnOnce() + Send>;

#[derive(Default)]
struct EndState {
    is_ended: bool,
    is_resumed: bool,
    is_skipped: bool,
    choice: Option<String>,
    hook: Option<Hook>,
}

#[derive(Default)]
pub(crate) struct AskEnd {
    state: Mutex<EndState>,
    changed: Condvar,
}

impl AskEnd {
    pub(crate) fn end(&self) {
        let hook = {
            let mut state = lock_or_recover(&self.state);
            if state.is_ended {
                return;
            }
            state.is_ended = true;
            state.hook.take()
        };
        self.changed.notify_all();
        if let Some(hook) = hook {
            hook();
        }
    }

    pub(crate) fn skip(&self) {
        {
            let mut state = lock_or_recover(&self.state);
            if state.is_ended {
                return;
            }
            state.is_skipped = true;
        }
        self.end();
    }

    pub(crate) fn is_skipped(&self) -> bool {
        lock_or_recover(&self.state).is_skipped
    }

    pub(crate) fn is_ended(&self) -> bool {
        lock_or_recover(&self.state).is_ended
    }

    pub(crate) fn on_end(&self, hook: Hook) {
        let mut state = lock_or_recover(&self.state);
        if state.is_ended {
            drop(state);
            hook();
            return;
        }
        state.hook = Some(hook);
    }

    pub(crate) fn forget_hook(&self) {
        lock_or_recover(&self.state).hook = None;
    }

    pub(crate) fn choose(&self, credential_id: &str) {
        lock_or_recover(&self.state).choice = Some(credential_id.to_string());
        self.changed.notify_all();
    }

    pub(crate) fn resume(&self) {
        lock_or_recover(&self.state).is_resumed = true;
        self.changed.notify_all();
    }

    pub(crate) fn wait_resume(&self) -> bool {
        let mut state = lock_or_recover(&self.state);
        while !state.is_ended && !state.is_resumed {
            state = self.wait(state);
        }
        !state.is_ended
    }

    fn wait<'a>(&self, state: MutexGuard<'a, EndState>) -> MutexGuard<'a, EndState> {
        self.changed
            .wait(state)
            .unwrap_or_else(PoisonError::into_inner)
    }

    pub(crate) fn wait_choice(&self) -> Option<String> {
        let mut state = lock_or_recover(&self.state);
        while !state.is_ended && state.choice.is_none() {
            state = self.wait(state);
        }
        if state.is_ended {
            return None;
        }
        state.choice.take()
    }

    pub(crate) fn wait_until_ended(&self) {
        let mut state = lock_or_recover(&self.state);
        while !state.is_ended {
            state = self.wait(state);
        }
    }

    pub(crate) fn wait_end(&self, limit: Duration) -> bool {
        let state = lock_or_recover(&self.state);
        let (state, _) = self
            .changed
            .wait_timeout_while(state, limit, |state| !state.is_ended)
            .unwrap_or_else(PoisonError::into_inner);
        state.is_ended
    }
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Arc;

    use super::*;

    fn counting(calls: &Arc<AtomicUsize>) -> Hook {
        let calls = Arc::clone(calls);
        Box::new(move || {
            calls.fetch_add(1, Ordering::SeqCst);
        })
    }

    #[test]
    fn ending_runs_the_hook_once() {
        let end = AskEnd::default();
        let calls = Arc::new(AtomicUsize::new(0));
        end.on_end(counting(&calls));
        assert!(!end.is_ended());
        end.end();
        end.end();
        assert!(end.is_ended());
        assert_eq!(calls.load(Ordering::SeqCst), 1);
    }

    #[test]
    fn only_an_ask_the_person_skipped_first_is_marked_as_skipped() {
        let skipped = AskEnd::default();
        skipped.skip();
        skipped.end();
        assert!(skipped.is_ended());
        assert!(skipped.is_skipped());
        let ended = AskEnd::default();
        ended.end();
        ended.skip();
        assert!(!ended.is_skipped());
    }

    #[test]
    fn a_hook_set_after_the_end_runs_at_once() {
        let end = AskEnd::default();
        end.end();
        let calls = Arc::new(AtomicUsize::new(0));
        end.on_end(counting(&calls));
        assert_eq!(calls.load(Ordering::SeqCst), 1);
    }

    #[test]
    fn a_forgotten_hook_never_runs() {
        let end = AskEnd::default();
        let calls = Arc::new(AtomicUsize::new(0));
        end.on_end(counting(&calls));
        end.forget_hook();
        end.end();
        assert_eq!(calls.load(Ordering::SeqCst), 0);
    }

    #[test]
    fn a_choice_wakes_the_one_who_waits() {
        let end = Arc::new(AskEnd::default());
        let waiting = Arc::clone(&end);
        let waiter = std::thread::spawn(move || waiting.wait_choice());
        end.choose("one");
        assert_eq!(waiter.join().unwrap(), Some("one".to_string()));
    }

    #[test]
    fn an_end_wakes_the_one_who_waits_with_no_choice() {
        let end = Arc::new(AskEnd::default());
        let waiting = Arc::clone(&end);
        let waiter = std::thread::spawn(move || waiting.wait_choice());
        end.end();
        assert_eq!(waiter.join().unwrap(), None);
        end.choose("late");
        assert_eq!(end.wait_choice(), None);
    }

    #[test]
    fn a_resume_wakes_the_one_who_waits_and_an_end_says_no() {
        let end = Arc::new(AskEnd::default());
        let waiting = Arc::clone(&end);
        let waiter = std::thread::spawn(move || waiting.wait_resume());
        end.resume();
        assert!(waiter.join().unwrap());
        let ended = AskEnd::default();
        ended.resume();
        ended.end();
        assert!(!ended.wait_resume());
    }

    #[test]
    fn waiting_for_the_end_stops_at_the_limit() {
        let end = AskEnd::default();
        assert!(!end.wait_end(Duration::from_millis(5)));
        end.end();
        assert!(end.wait_end(Duration::from_secs(60)));
    }
}
