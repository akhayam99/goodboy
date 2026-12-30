use std::io::Read;
use std::sync::mpsc::{channel, Receiver};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

use portable_pty::{native_pty_system, CommandBuilder, PtySize};

use super::{attach, start, stop, Attached, CursorReply, PtyChild, StartParams};
use crate::proc::play::{self, ReadyFile, HEARD_MARK};
use crate::proc::tree::Road;
use crate::util::lock_or_recover;
use crate::util::test_time::at_most;

const PATIENCE: Duration = Duration::from_secs(30);
const CLOSED_AT_ONCE: Duration = Duration::from_secs(5);

fn screen(cols: u16) -> PtySize {
    PtySize {
        rows: 24,
        cols,
        pixel_width: 0,
        pixel_height: 0,
    }
}

pub(crate) struct Tab {
    pub(crate) child: PtyChild,
    pub(crate) attached: Attached,
    pub(crate) ready: ReadyFile,
    output: Arc<Mutex<Vec<u8>>>,
    is_over: Receiver<()>,
}

impl Tab {
    pub(crate) fn open(road: Road, script: &str) -> Self {
        let ready = ReadyFile::new();
        let mut command = CommandBuilder::new(play::player_binary());
        command.args(play::player_args());
        for (name, value) in play::player_env(script, ready.path()) {
            command.env(name, value);
        }
        Self {
            ready,
            ..Self::with(road, command)
        }
    }

    pub(crate) fn with(road: Road, mut command: CommandBuilder) -> Self {
        command.cwd(std::env::temp_dir());
        command.env("PATH", crate::path_env::resolved_path());
        let pair = native_pty_system()
            .openpty(screen(80))
            .expect("open a console");
        let child = start(StartParams {
            slave: pair.slave.as_ref(),
            command,
            road,
        })
        .expect("start the program");
        drop(pair.slave);
        let mut attached = attach(pair.master, &child, CursorReply::FromApp).expect("attach");
        let mut reader = std::mem::replace(&mut attached.reader, Box::new(std::io::empty()));
        let output = Arc::new(Mutex::new(Vec::new()));
        let sink = Arc::clone(&output);
        let (over, is_over) = channel();
        thread::spawn(move || {
            let mut buffer = [0_u8; 4096];
            while let Ok(count @ 1..) = reader.read(&mut buffer) {
                lock_or_recover(&sink).extend_from_slice(&buffer[..count]);
            }
            let _ = over.send(());
        });
        Self {
            child,
            attached,
            ready: ReadyFile::new(),
            output,
            is_over,
        }
    }

    pub(crate) fn heard(&self) -> Vec<u8> {
        lock_or_recover(&self.output).clone()
    }

    pub(crate) fn text(&self) -> String {
        String::from_utf8_lossy(&self.heard()).into_owned()
    }

    pub(crate) fn wait_until(&self, what: &str, is_so: impl Fn(&Self) -> bool) {
        let deadline = Instant::now() + at_most(PATIENCE);
        while !is_so(self) {
            assert!(
                Instant::now() < deadline,
                "no {what:?} in {:?}",
                self.text()
            );
            thread::sleep(Duration::from_millis(20));
        }
    }

    pub(crate) fn wait_for(&self, words: &str) -> String {
        self.wait_until(words, |tab| tab.text().contains(words));
        self.text()
    }

    pub(crate) fn is_heard_to_its_end(&self) -> bool {
        self.is_over.recv_timeout(at_most(PATIENCE)).is_ok()
    }

    pub(crate) fn exit_code(&mut self) -> u32 {
        let deadline = Instant::now() + at_most(PATIENCE);
        loop {
            if let Some(status) = self.child.try_wait().expect("look at the program") {
                return status.exit_code();
            }
            assert!(Instant::now() < deadline, "the program never ended");
            thread::sleep(Duration::from_millis(20));
        }
    }

    pub(crate) fn close(&mut self) {
        stop(&mut self.child, "contract-tab", "contract tab");
    }
}

#[test]
fn a_console_is_heard_to_its_last_word_and_keeps_the_exit_code() {
    let mut tab = Tab::open(Road::Shell, "say:first flood:400 say:last-word exit:7");

    assert_eq!(tab.exit_code(), 7);
    assert!(tab.is_heard_to_its_end(), "{:?}", tab.text());
    assert!(tab.text().contains("last-word"), "{:?}", tab.text());
}

#[test]
fn accents_go_in_and_come_out_whole() {
    let mut tab = Tab::open(Road::Shell, "say:perché-così hear exit:0");

    tab.wait_for("perché-così");
    tab.attached
        .input
        .send("caffè-über-señor\r".as_bytes().to_vec())
        .expect("type a line");

    tab.wait_for(&format!("{HEARD_MARK}caffè-über-señor"));
    assert_eq!(tab.exit_code(), 0);
}

#[test]
fn a_console_changes_size_while_its_program_writes() {
    let mut tab = Tab::open(Road::Shell, "ready flood:2000 say:last-word exit:0");
    tab.ready.wait();

    for cols in [100, 60, 132, 80] {
        tab.attached.master.resize(screen(cols)).expect("resize");
        thread::sleep(Duration::from_millis(100));
    }

    assert_eq!(tab.exit_code(), 0);
    assert!(tab.is_heard_to_its_end());
    assert!(tab.text().contains("last-word"));
}

#[test]
fn closing_a_console_ends_a_program_that_keeps_writing() {
    let mut tab = Tab::open(Road::Shell, "child:90000 ready flood:90000");
    let leader = tab.ready.wait();
    let started = play::child_pid_in(&tab.wait_for("fills the screen"));

    let asked = Instant::now();
    tab.close();
    let Tab {
        child,
        attached,
        is_over,
        ..
    } = tab;
    drop(child);
    drop(attached);

    assert!(asked.elapsed() < at_most(CLOSED_AT_ONCE));
    assert!(is_over.recv_timeout(at_most(PATIENCE)).is_ok());
    assert!(play::is_gone(leader));
    assert!(play::is_gone(started));
}

#[test]
fn a_script_that_is_stopped_leaves_nothing_behind() {
    let mut tab = Tab::open(Road::Run, "child:90000 ready wait:90000");
    let leader = tab.ready.wait();
    let started = play::child_pid_in(&tab.wait_for("child-pid="));

    tab.close();

    assert!(play::is_gone(leader));
    assert!(play::is_gone(started));
}
