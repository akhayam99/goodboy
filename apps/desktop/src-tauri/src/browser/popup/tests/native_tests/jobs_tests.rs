use std::cell::Cell;

use serde_json::{json, Value};

use super::upload_site_tests::{serve, UploadSite};
use super::upload_tests::{lend_wide, two_pictures, NAMES};
use super::*;

struct Job<'a> {
    scout: Scout<'a>,
    name: &'static str,
    begun: Instant,
    steps: Cell<usize>,
    looks: Cell<usize>,
    asks: Cell<usize>,
    dead_ends: Cell<usize>,
}

type Answered = Result<Value, BridgeError>;

impl<'a> Job<'a> {
    fn start(probe: &'a Probe, sites: &UploadSite, name: &'static str) -> Self {
        Self::start_at(probe, sites, (name, &format!("/jobs?job={name}")))
    }

    fn start_at(probe: &'a Probe, sites: &UploadSite, (name, path): (&'static str, &str)) -> Self {
        let address = format!("{}{path}", sites.site);
        Self {
            scout: lend_wide(probe, &sites.site, &address),
            name,
            begun: Instant::now(),
            steps: Cell::new(0),
            looks: Cell::new(0),
            asks: Cell::new(0),
            dead_ends: Cell::new(0),
        }
    }

    fn look(&self) -> Value {
        self.looks.set(self.looks.get() + 1);
        live::list(
            &self.scout.probe.app,
            ListCall {
                tab_id: &self.scout.tab,
                session_id: self.scout.session,
                role: "scout",
                run_id: None,
                reference: None,
            },
        )
        .expect("controls")
    }

    fn find(&self, name: &str) -> Option<String> {
        let seen = self.look();
        let rows = seen["controls"].as_array()?;
        let row = rows.iter().find(|row| row["name"] == name)?;
        row["ref"].as_str().map(str::to_string)
    }

    fn step(&self, what: &str, act: impl FnOnce() -> Answered) -> bool {
        self.steps.set(self.steps.get() + 1);
        let ended = act();
        let state = ended
            .as_ref()
            .ok()
            .and_then(|value| value["state"].as_str())
            .unwrap_or("failed")
            .to_string();
        if state == "asked" {
            self.asks.set(self.asks.get() + 1);
        }
        let is_done = matches!(state.as_str(), "done" | "attached");
        if !is_done {
            self.dead_ends.set(self.dead_ends.get() + 1);
            println!("  {}: {what} {ended:?}", self.name);
        }
        is_done
    }

    fn on(&self, name: &str, act: impl FnOnce(&str) -> Answered) -> bool {
        let Some(reference) = self.find(name) else {
            self.dead_ends.set(self.dead_ends.get() + 1);
            println!("  {}: {name} is not in the list", self.name);
            return false;
        };
        self.step(name, || act(&reference))
    }

    fn press(&self, name: &str) -> bool {
        self.on(name, |reference| self.scout.click(reference))
    }

    fn write(&self, name: &str, text: &str) -> bool {
        self.on(name, |reference| {
            self.scout.act(Verb::Type, reference, Some(text))
        })
    }

    fn page(&self, script: &str) -> Value {
        self.scout.probe.eval(&self.scout.tab, script)
    }

    fn end(self, is_done: bool) {
        println!(
            "job {} | done {is_done} | steps {} | looks {} | seconds {:.1} | questions {} | dead ends {}",
            self.name,
            self.steps.get(),
            self.looks.get(),
            self.begun.elapsed().as_secs_f32(),
            self.asks.get(),
            self.dead_ends.get(),
        );
        assert!(is_done, "{} did not end", self.name);
        assert_eq!(self.asks.get() + self.dead_ends.get(), 0, "{}", self.name);
        self.scout.probe.end(self.scout.session);
    }
}

fn edits_a_description_with_files(probe: &Probe, sites: &UploadSite, folder: &Path) {
    let job = Job::start_at(probe, sites, ("edit", "/request-77"));
    job.on("Description", |reference| {
        job.scout
            .act_at(Verb::Type, reference, Some(" Two pictures."), Some("end"))
    });
    job.on("Paste, drop, or click to add files", |reference| {
        job.scout.attach(reference, folder, &NAMES)
    });
    job.press("Save");
    let text = job.page("about.value").to_string();
    let is_done = text.matches("](/assets/42)").count() == 2 && text.contains("Two pictures.");
    job.end(is_done);
}

fn fills_a_long_form(probe: &Probe, sites: &UploadSite) {
    let job = Job::start(probe, sites, "form");
    for (name, text) in [
        ("Customer", "Harborline"),
        ("Contact", "Northwind desk"),
        ("Street", "12 Harbour Road"),
        ("City", "Acme City"),
        ("Postal area", "North"),
        ("Reference", "R-77"),
        ("Mail", "desk@harborline.test"),
        ("Amount", "420"),
        ("Due date", "2027-01-31"),
        ("Meeting time", "09:30"),
        ("Notes", "Call before noon.\nAsk for the desk."),
    ] {
        job.write(name, text);
    }
    job.on("Status", |reference| job.scout.choose(reference, "Paid"));
    job.press("Urgent");
    job.press("Save changes");
    let saved = job.page("saved");
    println!("  form saved {saved}");
    let is_done = saved["Due date"] == "2027-01-31" && saved["Status"] == "Paid";
    job.end(is_done);
}

fn finds_one_in_a_long_list(probe: &Probe, sites: &UploadSite) {
    let job = Job::start(probe, sites, "list");
    for _ in 0..5 {
        let seen = job.look();
        let rows = seen["controls"].as_array().cloned().unwrap_or_default();
        let ref_in = |row: &Value| row["ref"].as_str().unwrap_or_default().to_string();
        if let Some(row) = rows.iter().find(|row| row["name"] == "Order 377") {
            job.step("Order 377", || job.scout.click(&ref_in(row)));
            break;
        }
        let last = rows.last().map(ref_in).unwrap_or_default();
        job.step("scroll", || job.scout.act(Verb::Scroll, &last, None));
    }
    std::thread::sleep(QUIET);
    let is_done = job.page("document.title") == "Order 377";
    job.end(is_done);
}

fn waits_for_a_page_that_loads_late(probe: &Probe, sites: &UploadSite) {
    let job = Job::start(probe, sites, "late");
    job.press("Invoices");
    let is_there = job.press("Invoice 9");
    let is_done = is_there && job.page("saved") == "Invoice 9";
    job.end(is_done);
}

fn uses_the_widgets(probe: &Probe, sites: &UploadSite) {
    let job = Job::start(probe, sites, "widgets");
    job.press("More actions");
    job.press("Copy link");
    job.press("Owner");
    job.press("Cascadia");
    job.press("Pick a team");
    job.press("notify-relay");
    job.write("Start date", "2027-02-01");
    job.write("Note", "First line\nSecond line");
    job.write("Tax code", "T-42");
    job.press("Keep tax code");
    let got = job.page("[picked, start.value, note.innerText, inner.contentWindow.saved]");
    println!("  widgets hold {got}");
    let want = json!([
        { "menu": "Copy link", "owner": "Cascadia", "team": "notify-relay" },
        "2027-02-01",
        "First line\nSecond line",
        "T-42"
    ]);
    job.end(got == want);
}

fn a_removal_asks_wherever_it_is(probe: &Probe, sites: &UploadSite) {
    let job = Job::start(probe, sites, "widgets");
    for name in ["Delete team", "Delete tax code"] {
        let reference = job.find(name).expect(name);
        let asked = job.scout.click(&reference).expect("asks");
        job.scout.answered(&asked, false);
    }
    assert_eq!(
        job.page("[removed, inner.contentWindow.removed ?? false]"),
        json!([false, false])
    );
    println!("ok a removal asks in a plain box and inside a frame");
    probe.end(job.scout.session);
}

pub(super) fn drive_jobs(probe: &Probe) {
    let sites = serve();
    let folder = two_pictures();
    edits_a_description_with_files(probe, &sites, &folder);
    let _ = std::fs::remove_dir_all(&folder);
    fills_a_long_form(probe, &sites);
    finds_one_in_a_long_list(probe, &sites);
    waits_for_a_page_that_loads_late(probe, &sites);
    uses_the_widgets(probe, &sites);
    a_removal_asks_wherever_it_is(probe, &sites);
}
