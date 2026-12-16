use std::collections::VecDeque;
use std::sync::{Condvar, Mutex, MutexGuard};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum Kind {
    Meeting,
    Final,
    Partial,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) struct Superseded;

struct Entry {
    ticket: u64,
    kind: Kind,
}

#[derive(Default)]
struct Line {
    next_ticket: u64,
    queue: VecDeque<Entry>,
    is_busy: bool,
}

#[derive(Default)]
pub(super) struct Turnstile {
    line: Mutex<Line>,
    changed: Condvar,
}

pub(super) struct Turn<'a> {
    turnstile: &'a Turnstile,
}

fn lock(mutex: &Mutex<Line>) -> MutexGuard<'_, Line> {
    mutex
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

fn next_ticket_of(queue: &VecDeque<Entry>) -> Option<u64> {
    queue
        .iter()
        .find(|entry| entry.kind != Kind::Meeting)
        .or_else(|| queue.front())
        .map(|entry| entry.ticket)
}

impl Turnstile {
    #[cfg(test)]
    pub(super) fn waiting(&self) -> usize {
        lock(&self.line).queue.len()
    }

    pub(super) fn wait(&self, kind: Kind) -> Result<Turn<'_>, Superseded> {
        let mut line = lock(&self.line);
        let ticket = line.next_ticket;
        line.next_ticket += 1;
        if kind != Kind::Meeting {
            line.queue.retain(|entry| entry.kind != Kind::Partial);
            self.changed.notify_all();
        }
        line.queue.push_back(Entry { ticket, kind });
        loop {
            if !line.queue.iter().any(|entry| entry.ticket == ticket) {
                return Err(Superseded);
            }
            if !line.is_busy && next_ticket_of(&line.queue) == Some(ticket) {
                line.queue.retain(|entry| entry.ticket != ticket);
                line.is_busy = true;
                return Ok(Turn { turnstile: self });
            }
            line = self
                .changed
                .wait(line)
                .unwrap_or_else(|poisoned| poisoned.into_inner());
        }
    }
}

impl Drop for Turn<'_> {
    fn drop(&mut self) {
        lock(&self.turnstile.line).is_busy = false;
        self.turnstile.changed.notify_all();
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::mpsc::channel;
    use std::sync::Arc;
    use std::time::Duration;

    fn queued(turnstile: &Turnstile) -> usize {
        lock(&turnstile.line).queue.len()
    }

    fn wait_until_queued(turnstile: &Turnstile, count: usize) {
        for _ in 0..2_000 {
            if queued(turnstile) == count {
                return;
            }
            std::thread::sleep(Duration::from_millis(2));
        }
        panic!("the line never reached {count} waiting");
    }

    #[test]
    fn a_command_runs_before_meeting_windows_that_queued_earlier() {
        let turnstile = Arc::new(Turnstile::default());
        let holding = turnstile.wait(Kind::Meeting).expect("first");
        let (sender, receiver) = channel();
        let mut workers = Vec::new();
        for (name, kind) in [
            ("meeting-1", Kind::Meeting),
            ("meeting-2", Kind::Meeting),
            ("command", Kind::Final),
        ] {
            let shared = Arc::clone(&turnstile);
            let sender = sender.clone();
            let expected = queued(&turnstile) + 1;
            workers.push(std::thread::spawn(move || {
                let turn = shared.wait(kind).expect("turn");
                sender.send(name).expect("send");
                drop(turn);
            }));
            wait_until_queued(&turnstile, expected);
        }
        drop(holding);
        for worker in workers {
            worker.join().expect("join");
        }
        let order: Vec<&str> = receiver.try_iter().collect();
        assert_eq!(order, ["command", "meeting-1", "meeting-2"]);
    }

    #[test]
    fn a_command_never_interrupts_the_decode_in_progress() {
        let turnstile = Arc::new(Turnstile::default());
        let holding = turnstile.wait(Kind::Meeting).expect("first");
        let (sender, receiver) = channel();
        let waiting = {
            let turnstile = Arc::clone(&turnstile);
            std::thread::spawn(move || {
                let turn = turnstile.wait(Kind::Final).expect("turn");
                sender.send("command").expect("send");
                drop(turn);
            })
        };
        wait_until_queued(&turnstile, 1);
        assert!(receiver.recv_timeout(Duration::from_millis(80)).is_err());
        drop(holding);
        assert_eq!(receiver.recv_timeout(Duration::from_secs(5)), Ok("command"));
        waiting.join().expect("join");
    }

    #[test]
    fn meeting_windows_keep_their_order() {
        let turnstile = Arc::new(Turnstile::default());
        let holding = turnstile.wait(Kind::Final).expect("first");
        let (sender, receiver) = channel();
        let mut workers = Vec::new();
        for index in 0..4 {
            let shared = Arc::clone(&turnstile);
            let sender = sender.clone();
            workers.push(std::thread::spawn(move || {
                let turn = shared.wait(Kind::Meeting).expect("turn");
                sender.send(index).expect("send");
                drop(turn);
            }));
            wait_until_queued(&turnstile, index + 1);
        }
        drop(holding);
        for worker in workers {
            worker.join().expect("join");
        }
        assert_eq!(receiver.try_iter().collect::<Vec<_>>(), [0, 1, 2, 3]);
    }

    #[test]
    fn a_newer_command_drops_the_partial_still_waiting() {
        let turnstile = Arc::new(Turnstile::default());
        let holding = turnstile.wait(Kind::Meeting).expect("first");
        let stale = {
            let turnstile = Arc::clone(&turnstile);
            std::thread::spawn(move || turnstile.wait(Kind::Partial).map(|_| ()))
        };
        wait_until_queued(&turnstile, 1);
        let fresh = {
            let turnstile = Arc::clone(&turnstile);
            std::thread::spawn(move || turnstile.wait(Kind::Partial).map(|_| ()))
        };
        assert_eq!(stale.join().expect("join"), Err(Superseded));
        wait_until_queued(&turnstile, 1);
        drop(holding);
        assert_eq!(fresh.join().expect("join"), Ok(()));
    }

    #[test]
    fn a_final_phrase_drops_the_partial_still_waiting_and_runs_itself() {
        let turnstile = Arc::new(Turnstile::default());
        let holding = turnstile.wait(Kind::Meeting).expect("first");
        let stale = {
            let turnstile = Arc::clone(&turnstile);
            std::thread::spawn(move || turnstile.wait(Kind::Partial).map(|_| ()))
        };
        wait_until_queued(&turnstile, 1);
        let last = {
            let turnstile = Arc::clone(&turnstile);
            std::thread::spawn(move || turnstile.wait(Kind::Final).map(|_| ()))
        };
        assert_eq!(stale.join().expect("join"), Err(Superseded));
        wait_until_queued(&turnstile, 1);
        drop(holding);
        assert_eq!(last.join().expect("join"), Ok(()));
    }

    #[test]
    fn a_meeting_window_never_drops_a_partial() {
        let turnstile = Arc::new(Turnstile::default());
        let holding = turnstile.wait(Kind::Final).expect("first");
        let partial = {
            let turnstile = Arc::clone(&turnstile);
            std::thread::spawn(move || turnstile.wait(Kind::Partial).map(|_| ()))
        };
        wait_until_queued(&turnstile, 1);
        let meeting = {
            let turnstile = Arc::clone(&turnstile);
            std::thread::spawn(move || turnstile.wait(Kind::Meeting).map(|_| ()))
        };
        wait_until_queued(&turnstile, 2);
        drop(holding);
        assert_eq!(partial.join().expect("join"), Ok(()));
        assert_eq!(meeting.join().expect("join"), Ok(()));
    }
}
