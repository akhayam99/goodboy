#![cfg(target_os = "macos")]

use std::path::{Path, PathBuf};
use std::process::{Child, Command};
use std::sync::atomic::{AtomicU32, Ordering};
use std::time::Duration;

use goodboy_mail_wire::caller::{is_program_of, is_sent_by, is_signed_as, seal_of};
use goodboy_mail_wire::port::{Inbox, Letter};
use goodboy_mail_wire::rule::{app_rule, line_name, mail_rule};

const SOON: Duration = Duration::from_secs(5);
static COUNT: AtomicU32 = AtomicU32::new(0);

struct Place(PathBuf);

impl Place {
    fn new() -> Self {
        let count = COUNT.fetch_add(1, Ordering::SeqCst);
        let path =
            std::env::temp_dir().join(format!("goodboy-mail-wire-{}-{count}", std::process::id()));
        std::fs::create_dir_all(&path).unwrap();
        Self(path)
    }

    fn signed(&self, example: &str, name: &str, id: &str) -> PathBuf {
        let from = Path::new(env!("CARGO_TARGET_TMPDIR"))
            .parent()
            .unwrap()
            .join("debug/examples")
            .join(example);
        let to = self.0.join(name);
        std::fs::copy(from, &to).unwrap();
        let done = Command::new("/usr/bin/codesign")
            .args(["--force", "--sign", "-", "--identifier", id])
            .arg(&to)
            .output()
            .unwrap();
        assert!(done.status.success());
        to
    }
}

impl Drop for Place {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

struct Running(Child);

impl Drop for Running {
    fn drop(&mut self) {
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}

fn letter_from(program: &Path, then: Option<&Path>) -> (Letter, Running) {
    let count = COUNT.fetch_add(1, Ordering::SeqCst);
    let name = line_name((u128::from(std::process::id()) << 32) | u128::from(count));
    let inbox = Inbox::named(&name).unwrap();
    let mut command = Command::new(program);
    command.arg(&name).args(then);
    let child = Running(command.spawn().unwrap());
    let letter = inbox.receive(SOON).unwrap();
    (letter, child)
}

fn seal_rule(program: &Path) -> String {
    let seal: String = seal_of(program)
        .unwrap()
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect();
    format!("cdhash H\"{seal}\"")
}

#[test]
fn the_program_we_expect_is_known_by_the_message_it_sent() {
    let place = Place::new();
    let sender = place.signed("sender", "sender", "test.goodboy.sender");
    let (letter, child) = letter_from(&sender, None);
    assert!(is_sent_by(&letter.token, &seal_rule(&sender)));
    assert_eq!(letter.token.pid(), child.0.id() as i32);
    assert!(is_program_of(letter.token.pid(), &seal_rule(&sender)));
    assert!(!is_program_of(letter.token.pid(), "anchor apple"));
}

#[test]
fn a_program_with_our_name_and_another_signature_is_refused() {
    let place = Place::new();
    let sender = place.signed("sender", "sender", "com.goodboy.desktop");
    let (letter, _child) = letter_from(&sender, None);
    assert!(is_sent_by(
        &letter.token,
        "identifier \"com.goodboy.desktop\""
    ));
    assert!(!is_sent_by(&letter.token, &app_rule()));
    assert!(!is_sent_by(&letter.token, &mail_rule()));
    let other = place.signed("stay", "stay", "com.goodboy.desktop");
    assert!(!is_sent_by(&letter.token, &seal_rule(&other)));
}

#[test]
fn a_program_that_sends_and_then_becomes_the_right_one_is_refused() {
    let place = Place::new();
    let sender = place.signed("sender", "sender", "test.goodboy.sender");
    let real = place.signed("stay", "stay", "test.goodboy.real");
    let (letter, child) = letter_from(&sender, Some(&real));
    std::thread::sleep(Duration::from_millis(400));
    let listed = Command::new("/bin/ps")
        .args(["-o", "comm=", "-p", &child.0.id().to_string()])
        .output()
        .unwrap();
    assert!(String::from_utf8_lossy(&listed.stdout).contains("stay"));
    assert!(!is_sent_by(&letter.token, &seal_rule(&real)));
}

#[test]
fn a_sender_that_is_gone_is_refused() {
    let place = Place::new();
    let sender = place.signed("sender", "sender", "test.goodboy.sender");
    let rule = seal_rule(&sender);
    let (letter, child) = letter_from(&sender, None);
    drop(child);
    assert!(!is_sent_by(&letter.token, &rule));
}

#[test]
fn a_file_is_known_by_its_seal_and_one_changed_byte_breaks_it() {
    let place = Place::new();
    let program = place.signed("stay", "stay", "test.goodboy.stay");
    let rule = seal_rule(&program);
    assert!(is_signed_as(&program, &rule));
    assert!(!is_signed_as(&program, &mail_rule()));
    let mut bytes = std::fs::read(&program).unwrap();
    let middle = bytes.len() / 2;
    bytes[middle] ^= 0xff;
    let changed = place.0.join("changed");
    std::fs::write(&changed, bytes).unwrap();
    assert!(!is_signed_as(&changed, &rule));
    assert!(!is_signed_as(&place.0.join("missing"), &rule));
}

#[test]
fn a_rule_that_does_not_parse_lets_nobody_in() {
    let place = Place::new();
    let sender = place.signed("sender", "sender", "test.goodboy.sender");
    let (letter, _child) = letter_from(&sender, None);
    assert!(!is_sent_by(&letter.token, "identifier"));
    assert!(!is_sent_by(&letter.token, ""));
}
