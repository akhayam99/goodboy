use std::io::Cursor;
use std::sync::mpsc::sync_channel;
use std::sync::Arc;
use std::thread;
use std::time::Duration;

use super::{CursorQuestions, Drain, Heard, Pump};
use crate::proc::play;
use crate::proc::process_handle::{ProcessHandle, Reach};
use crate::proc::pty::contract_tests::Tab;
use crate::proc::tree::Road;

const LONG_ENOUGH_TO_BE_ENDED: Duration = Duration::from_secs(3);

struct Loose(ProcessHandle);

impl Loose {
    fn with(pid: u32) -> Self {
        Self(ProcessHandle::open(pid, Reach::Control).expect("open a loose program"))
    }

    fn is_left_alone(&self) -> bool {
        !self.0.has_ended_within(LONG_ENOUGH_TO_BE_ENDED)
    }
}

impl Drop for Loose {
    fn drop(&mut self) {
        let _ = self.0.end();
    }
}

#[test]
fn a_question_about_the_cursor_is_found_across_two_reads() {
    let mut questions = CursorQuestions::default();
    let mut count = |bytes: &[u8]| questions.count(bytes);

    assert_eq!(count(b"plain text"), 0);
    assert_eq!(count(b"a\x1b[6nb\x1b[6n"), 2);
    assert_eq!(count(b"\x1b["), 0);
    assert_eq!(count(b"6n"), 1);
    assert_eq!(count(b"\x1b\x1b[6n"), 1);
    assert_eq!(count(b"\x1b[5n\x1b[6"), 0);
    assert_eq!(count(b"m"), 0);
}

#[test]
fn an_output_that_waits_for_a_slow_reader_is_not_an_open_console() {
    let still_for = Duration::from_millis(50);
    let (heard, listener) = sync_channel(0);
    let drain = Arc::new(Drain::default());
    let pump = Pump {
        output: Box::new(Cursor::new(b"the last line".to_vec())),
        heard,
        drain: Arc::clone(&drain),
        answers: None,
    };
    thread::spawn(move || pump.run());
    let waited = thread::spawn(move || drain.is_over_once_still_for(still_for));
    thread::sleep(still_for * 8);

    assert!(matches!(listener.recv(), Ok(Heard::Bytes(bytes)) if bytes == b"the last line"));
    assert!(matches!(listener.recv(), Ok(Heard::Over)));
    assert!(waited.join().expect("the wait"));
}

#[test]
fn an_output_that_never_moves_is_an_open_console() {
    let drain = Drain::default();

    assert!(!drain.is_over_once_still_for(Duration::from_millis(50)));
}

#[test]
fn a_tab_that_ends_by_itself_closes_nothing_that_is_still_open() {
    let mut tab = Tab::open(Road::Shell, "loose:ready,wait=90000 wait:4000 exit:0");
    let loose = Loose::with(tab.ready.wait());

    assert_eq!(tab.exit_code(), 0);
    assert!(tab.is_heard_to_its_end());
    drop(tab);

    assert!(loose.is_left_alone());
}

#[test]
fn a_script_that_ends_by_itself_takes_along_what_it_started() {
    let mut tab = Tab::open(Road::Run, "loose:ready,wait=90000 wait:4000 exit:0");
    let loose = tab.ready.wait();

    assert_eq!(tab.exit_code(), 0);
    assert!(tab.is_heard_to_its_end());

    assert!(play::is_gone(loose));
}

#[test]
fn closing_a_tab_spares_a_window_and_ends_the_rest() {
    let mut tab = Tab::open(
        Road::Shell,
        "child:90000 loose:window,ready,wait=90000 wait:90000",
    );
    let window = Loose::with(tab.ready.wait());
    let hidden = play::child_pid_in(&tab.wait_for("child-pid="));

    tab.close();

    assert!(tab.child.has_ended_within(LONG_ENOUGH_TO_BE_ENDED));
    assert!(play::is_gone(hidden));
    drop(tab);
    assert!(window.is_left_alone());
}

#[test]
fn closing_a_tab_ends_a_loose_program_that_shows_no_window() {
    let mut tab = Tab::open(Road::Shell, "loose:ready,wait=90000 wait:90000");
    let hidden = tab.ready.wait();

    tab.close();

    assert!(play::is_gone(hidden));
}

#[test]
fn a_tab_dropped_without_a_stop_ends_its_tree() {
    let tab = Tab::open(Road::Shell, "child:90000 ready wait:90000");
    let leader = tab.ready.wait();
    let started = play::child_pid_in(&tab.wait_for("child-pid="));

    drop(tab);

    assert!(play::is_gone(leader));
    assert!(play::is_gone(started));
}

#[test]
fn an_exit_code_of_259_is_an_end_and_not_a_program_that_runs() {
    let mut tab = Tab::open(Road::Shell, "exit:259");

    assert_eq!(tab.exit_code(), 259);
    assert!(tab.is_heard_to_its_end());
}
