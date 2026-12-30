use std::time::{Duration, Instant};

use goodboy_mail_wire::caller::is_sent_by;
use goodboy_mail_wire::message::{
    decode, encode, Answer, BadMessage, Hello, Reply, Request, Verb, PROTOCOL,
};
use goodboy_mail_wire::port::{Inbox, Letter, Outbox, PortError};

use crate::apples_mail::Running;
use crate::verbs::{args_of, script_of};

const SEND: Duration = Duration::from_secs(10);
const LOOK: Duration = Duration::from_millis(500);
const IDLE: Duration = Duration::from_secs(5 * 60);
const ALLOWED: i32 = 0;
const NOT_RUNNING: i32 = -600;
const REQUEST_BYTES: usize = 1024 * 1024;

pub trait Mail {
    fn running(&self) -> Running;
    fn status(&self) -> i32;
    fn run(&self, script: &str, args: &[String]) -> Result<String, i32>;
}

fn answer_to(request: &Request, mail: &dyn Mail) -> Answer {
    if !args_of(request.verb).contains(&request.args.len()) {
        return Answer::Refused;
    }
    let running = mail.running();
    if running == Running::Stranger {
        return Answer::Refused;
    }
    let status = mail.status();
    let Some(script) = script_of(request.verb) else {
        return Answer::Status(status);
    };
    if running == Running::Nobody {
        return Answer::Fault(NOT_RUNNING);
    }
    if request.verb != Verb::Accounts && status != ALLOWED {
        return Answer::Fault(status);
    }
    match mail.run(script, &request.args) {
        Ok(text) => Answer::Text(text),
        Err(number) => Answer::Fault(number),
    }
}

fn reply_to(letter: Letter, mail: &dyn Mail) -> bool {
    let Some(mut back) = letter.answer_to else {
        return false;
    };
    let answer = match decode::<Request>(&letter.bytes) {
        Ok(request) => answer_to(&request, mail),
        Err(BadMessage::OtherProtocol(_) | BadMessage::NotOurs | BadMessage::TooLong) => {
            Answer::Refused
        }
    };
    let reply = Reply {
        protocol: PROTOCOL,
        answer,
    };
    let bytes = encode(&reply).or_else(|_| {
        encode(&Reply {
            protocol: PROTOCOL,
            answer: Answer::Refused,
        })
    });
    if let Ok(bytes) = bytes {
        let _ = back.send(&bytes, None, SEND);
    }
    true
}

pub fn serve(name: &str, rule: &str, mail: &dyn Mail) -> Result<(), PortError> {
    let mut door = Outbox::find(name)?;
    let inbox = Inbox::private()?;
    let hello = encode(&Hello { protocol: PROTOCOL }).map_err(|_| PortError::BadShape)?;
    door.introduce(&hello, &inbox, SEND)?;
    let mut last = Instant::now();
    while last.elapsed() < IDLE {
        let letter = inbox.receive_from(LOOK, REQUEST_BYTES, |token| is_sent_by(token, rule));
        match letter {
            Ok(letter) => {
                if reply_to(letter, mail) {
                    last = Instant::now();
                }
            }
            Err(PortError::TimedOut) => {}
            Err(PortError::BadShape | PortError::TooLong | PortError::Stranger) => {}
            Err(PortError::Kernel(_)) => {}
        }
        if door.is_dead() {
            break;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use std::cell::RefCell;

    use super::*;

    struct Fake {
        status: i32,
        running: Running,
        ran: RefCell<Vec<Vec<String>>>,
    }

    impl Mail for Fake {
        fn running(&self) -> Running {
            self.running
        }

        fn status(&self) -> i32 {
            self.status
        }

        fn run(&self, _script: &str, args: &[String]) -> Result<String, i32> {
            self.ran.borrow_mut().push(args.to_vec());
            Ok("done".to_string())
        }
    }

    fn fake(status: i32) -> Fake {
        Fake {
            status,
            running: Running::ApplesMail,
            ran: RefCell::default(),
        }
    }

    fn request(verb: Verb, count: usize) -> Request {
        Request {
            protocol: PROTOCOL,
            verb,
            args: vec!["1".to_string(); count],
        }
    }

    #[test]
    fn only_the_accounts_may_make_macos_ask() {
        for status in [-1744, -1743, -600] {
            let mail = fake(status);
            for (verb, count) in [
                (Verb::Alive, 0),
                (Verb::Boxes, 2),
                (Verb::Fetch, 1),
                (Verb::Newest, 4),
                (Verb::Mails, 6),
                (Verb::Open, 6),
                (Verb::Draft, 9),
            ] {
                assert_eq!(
                    answer_to(&request(verb, count), &mail),
                    Answer::Fault(status)
                );
            }
            assert!(mail.ran.borrow().is_empty());
            assert_eq!(
                answer_to(&request(Verb::Accounts, 1), &mail),
                Answer::Text("done".to_string())
            );
        }
    }

    #[test]
    fn an_app_that_only_calls_itself_mail_gets_nothing() {
        let mail = Fake {
            running: Running::Stranger,
            ..fake(0)
        };
        for (verb, count) in [(Verb::State, 0), (Verb::Accounts, 1), (Verb::Draft, 9)] {
            assert_eq!(answer_to(&request(verb, count), &mail), Answer::Refused);
        }
        assert!(mail.ran.borrow().is_empty());
    }

    #[test]
    fn no_script_runs_while_mail_is_closed() {
        let mail = Fake {
            running: Running::Nobody,
            ..fake(-600)
        };
        for (verb, count) in [
            (Verb::Accounts, 1),
            (Verb::Fetch, 1),
            (Verb::Mails, 6),
            (Verb::Draft, 9),
        ] {
            assert_eq!(answer_to(&request(verb, count), &mail), Answer::Fault(-600));
        }
        assert!(mail.ran.borrow().is_empty());
        assert_eq!(
            answer_to(&request(Verb::State, 0), &mail),
            Answer::Status(-600)
        );
    }

    #[test]
    fn the_state_runs_nothing() {
        let mail = fake(-1744);
        assert_eq!(
            answer_to(&request(Verb::State, 0), &mail),
            Answer::Status(-1744)
        );
        assert!(mail.ran.borrow().is_empty());
    }

    #[test]
    fn a_wrong_number_of_arguments_never_reaches_a_script() {
        let mail = fake(0);
        for (verb, count) in [
            (Verb::Accounts, 2),
            (Verb::Fetch, 0),
            (Verb::Mails, 5),
            (Verb::Draft, 8),
        ] {
            assert_eq!(answer_to(&request(verb, count), &mail), Answer::Refused);
        }
        assert!(mail.ran.borrow().is_empty());
    }
}
