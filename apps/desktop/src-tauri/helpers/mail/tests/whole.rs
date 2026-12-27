#![cfg(target_os = "macos")]

use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicU32, Ordering};
use std::time::{Duration, Instant};

use goodboy_mail_wire::caller::seal_of;
use goodboy_mail_wire::client::{Line, LineError};
use goodboy_mail_wire::launch::start;
use goodboy_mail_wire::message::{Answer, Verb};
use goodboy_mail_wire::place::{copy_in, ready, shipped_in, PlaceError};

const LIMIT: Duration = Duration::from_secs(10);
const REGISTER: &str = "/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister";
static COUNT: AtomicU32 = AtomicU32::new(0);

struct Place(PathBuf);

impl Place {
    fn new() -> Self {
        let count = COUNT.fetch_add(1, Ordering::SeqCst);
        let base = std::fs::canonicalize(std::env::temp_dir()).unwrap();
        let path = base.join(format!("goodboy-mail-test-{}-{count}", std::process::id()));
        std::fs::create_dir_all(&path).unwrap();
        Self(path)
    }

    fn app(&self, folder: &str, program: &Path, rule: Option<&str>) -> PathBuf {
        let app = self.0.join(folder).join("Goodboy Mail.app");
        let contents = app.join("Contents");
        std::fs::create_dir_all(contents.join("MacOS")).unwrap();
        std::fs::create_dir_all(contents.join("Resources")).unwrap();
        let plist = std::fs::read_to_string("bundle/Info.plist")
            .unwrap()
            .replace("com.goodboy.desktop.mail", "test.goodboy.mail");
        std::fs::write(contents.join("Info.plist"), plist).unwrap();
        std::fs::copy(program, contents.join("MacOS/goodboy-mail")).unwrap();
        if let Some(rule) = rule {
            std::fs::write(contents.join("Resources/rule"), rule).unwrap();
        }
        sign(&app);
        app
    }
}

impl Drop for Place {
    fn drop(&mut self) {
        for app in apps_under(&self.0) {
            let _ = Command::new(REGISTER).arg("-u").arg(app).output();
        }
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

fn apps_under(folder: &Path) -> Vec<PathBuf> {
    let Ok(entries) = std::fs::read_dir(folder) else {
        return Vec::new();
    };
    entries
        .flatten()
        .filter(|entry| entry.file_type().is_ok_and(|kind| kind.is_dir()))
        .flat_map(|entry| {
            let path = entry.path();
            let mut found = apps_under(&path);
            if path.extension().is_some_and(|extension| extension == "app") {
                found.push(path);
            }
            found
        })
        .collect()
}

fn sign(app: &Path) {
    let done = Command::new("/usr/bin/codesign")
        .args(["--force", "--sign", "-"])
        .arg(app)
        .output()
        .unwrap();
    assert!(done.status.success(), "{:?}", done.stderr);
}

fn seal_rule(path: &Path) -> String {
    let seal: String = seal_of(path)
        .unwrap()
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect();
    format!("cdhash H\"{seal}\"")
}

fn stand_in() -> PathBuf {
    Path::new(env!("CARGO_BIN_EXE_goodboy-mail"))
        .parent()
        .unwrap()
        .join("examples/served")
}

fn us() -> String {
    seal_rule(&std::env::current_exe().unwrap())
}

fn is_running(pid: i32) -> bool {
    Command::new("/bin/ps")
        .args(["-p", &pid.to_string()])
        .output()
        .is_ok_and(|done| done.status.success())
}

fn ends(pid: i32) -> bool {
    let started = Instant::now();
    while started.elapsed() < Duration::from_secs(5) {
        if !is_running(pid) {
            return true;
        }
        std::thread::sleep(Duration::from_millis(100));
    }
    false
}

fn open(app: &Path) -> Line {
    Line::open(&seal_rule(app), |name| start(app, name)).unwrap()
}

#[test]
fn the_helper_starts_answers_and_leaves_with_us() {
    let place = Place::new();
    let app = place.app("alone", &stand_in(), Some(&us()));
    let mut line = open(&app);
    assert_eq!(line.ask(Verb::State, &[], LIMIT), Ok(Answer::Status(0)));
    let args = ["m".to_string(), "id".to_string()];
    assert_eq!(
        line.ask(Verb::Boxes, &args, LIMIT),
        Ok(Answer::Text("ran with 2".to_string()))
    );
    let pid = line.pid();
    drop(line);
    assert!(ends(pid));
}

#[test]
fn a_helper_that_passes_the_limit_is_ended() {
    let place = Place::new();
    let app = place.app("alone", &stand_in(), Some(&us()));
    let mut line = open(&app);
    let args = ["m".to_string(), "slow".to_string()];
    assert_eq!(
        line.ask(Verb::Boxes, &args, Duration::from_millis(600)),
        Err(LineError::TimedOut)
    );
    let pid = line.pid();
    line.end();
    assert!(ends(pid));
}

#[test]
fn a_helper_that_obeys_someone_else_gives_us_nothing() {
    let place = Place::new();
    let app = place.app(
        "alone",
        &stand_in(),
        Some("identifier \"com.goodboy.desktop\""),
    );
    let mut line = open(&app);
    assert_eq!(
        line.ask(Verb::State, &[], Duration::from_secs(2)),
        Err(LineError::Gone)
    );
    line.end();
}

#[test]
fn a_stranger_who_says_hello_is_not_our_helper() {
    let place = Place::new();
    let app = place.app("alone", &stand_in(), Some(&us()));
    let other = place.app("other", &stand_in(), Some("anchor apple"));
    let opened = Line::open(&seal_rule(&other), |name| start(&app, name));
    assert!(matches!(opened, Err(LineError::NoHello)));
    let mut stray = 0;
    let opened = Line::open(&seal_rule(&app), |name| {
        stray = start(&app, name)?;
        start(&other, name)
    });
    assert!(matches!(opened, Err(LineError::NoHello)));
    assert!(ends(stray));
}

#[test]
fn the_real_helper_ignores_a_program_that_is_not_goodboy() {
    let place = Place::new();
    let program = Path::new(env!("CARGO_BIN_EXE_goodboy-mail"));
    let app = place.app("alone", program, None);
    let mut line = open(&app);
    for verb in [Verb::State, Verb::Accounts] {
        let args = vec!["m".to_string(); usize::from(verb == Verb::Accounts)];
        assert_eq!(
            line.ask(verb, &args, Duration::from_secs(1)),
            Err(LineError::Gone)
        );
    }
    let pid = line.pid();
    drop(line);
    assert!(ends(pid));
}

#[test]
fn the_real_helper_never_works_inside_another_app_or_as_a_child() {
    let place = Place::new();
    let program = Path::new(env!("CARGO_BIN_EXE_goodboy-mail"));
    let nested = place.app("Goodboy.app/Contents/Helpers", program, None);
    let opened = Line::open(&seal_rule(&nested), |name| start(&nested, name));
    assert!(opened.is_err());
    let alone = place.app("alone", program, None);
    let opened = Line::open(&seal_rule(&alone), |name| {
        let mut child = Command::new(alone.join("Contents/MacOS/goodboy-mail"))
            .arg(name)
            .spawn()
            .ok()?;
        let pid = child.id() as i32;
        std::thread::spawn(move || child.wait());
        Some(pid)
    });
    assert!(matches!(opened, Err(LineError::NoHello)));
}

#[test]
fn the_copy_is_made_once_and_made_again_when_someone_touches_it() {
    let place = Place::new();
    let shipped = place.app("Goodboy.app/Contents/Helpers", &stand_in(), Some(&us()));
    let program = place.0.join("Goodboy.app/Contents/MacOS/goodboy-desktop");
    assert_eq!(shipped_in(&program).as_deref(), Some(shipped.as_path()));
    let rule = seal_rule(&shipped);
    let folder = place.0.join("support");
    let copy = ready(&shipped, &folder, &rule).unwrap();
    assert_eq!(copy, copy_in(&folder));
    let resource = copy.join("Contents/Resources/rule");
    let made = std::fs::metadata(&resource).unwrap().modified().unwrap();
    ready(&shipped, &folder, &rule).unwrap();
    assert_eq!(
        std::fs::metadata(&resource).unwrap().modified().unwrap(),
        made
    );
    std::fs::write(&resource, "anchor apple").unwrap();
    ready(&shipped, &folder, &rule).unwrap();
    assert_eq!(std::fs::read_to_string(&resource).unwrap(), us());
    std::fs::copy("/bin/ls", copy.join("Contents/MacOS/goodboy-mail")).unwrap();
    let again = ready(&shipped, &folder, &rule).unwrap();
    assert_eq!(seal_of(&again), seal_of(&shipped));
    assert_eq!(std::fs::read_dir(&folder).unwrap().count(), 1);
    let mut line = open(&again);
    assert_eq!(line.ask(Verb::State, &[], LIMIT), Ok(Answer::Status(0)));
}

#[test]
fn an_app_that_ships_without_our_signature_offers_nothing() {
    let place = Place::new();
    let shipped = place.app("Goodboy.app/Contents/Helpers", &stand_in(), Some(&us()));
    let folder = place.0.join("support");
    let rule = goodboy_mail_wire::rule::mail_rule();
    assert_eq!(ready(&shipped, &folder, &rule), Err(PlaceError::NotShipped));
    assert!(!folder.exists());
}

#[test]
fn a_folder_that_is_a_link_into_a_strangers_app_is_refused() {
    let place = Place::new();
    let program = Path::new(env!("CARGO_BIN_EXE_goodboy-mail"));
    let shipped = place.app("Goodboy.app/Contents/Helpers", program, None);
    let inner = place.app("Stranger.app/Contents/Helpers", program, None);
    let support = place.0.join("support");
    std::os::unix::fs::symlink(inner.parent().unwrap(), &support).unwrap();
    let rule = seal_rule(&shipped);
    let copy = ready(&shipped, &support, &rule).unwrap();
    let opened = Line::open(&rule, |name| start(&copy, name));
    assert!(opened.is_err(), "the helper works inside a stranger's app");
}

#[test]
fn an_app_put_in_place_after_the_check_gets_nothing() {
    let place = Place::new();
    let shipped = place.app("Goodboy.app/Contents/Helpers", &stand_in(), Some(&us()));
    let other = place.app("other", &stand_in(), Some("anchor apple"));
    let support = place.0.join("support");
    let rule = seal_rule(&shipped);
    let copy = ready(&shipped, &support, &rule).unwrap();
    let opened = Line::open(&rule, |name| {
        std::fs::remove_dir_all(&copy).unwrap();
        std::fs::rename(&other, &copy).unwrap();
        start(&copy, name)
    });
    assert!(matches!(opened, Err(LineError::NoHello)));
}

#[test]
fn a_helper_that_never_says_hello_is_ended() {
    let place = Place::new();
    let app = place.app("alone", &stand_in(), Some(&us()));
    let mut pid = 0;
    let opened = Line::open("anchor apple", |name| {
        let started = start(&app, name)?;
        unsafe { libc::kill(started, libc::SIGSTOP) };
        pid = started;
        Some(started)
    });
    assert!(opened.is_err());
    let has_ended = ends(pid);
    unsafe { libc::kill(pid, libc::SIGKILL) };
    assert!(has_ended, "the stuck helper is still there");
}
