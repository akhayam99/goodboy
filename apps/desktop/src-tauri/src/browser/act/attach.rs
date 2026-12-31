use std::time::Duration;

use base64::engine::general_purpose::STANDARD;
use base64::Engine as _;
use serde_json::json;

use super::acts::{read_again, run_checked, still_ours, Env, Pressing, Request, Script};
use super::cover::{asks_under_cover, CoverParams};
use super::desk::Planned;
use super::facts::{ActOutcome, ControlRead, Verb};
use super::files::{
    pick_again, pick_all, question_text_of, shown_name_of, FileRefusal, FileWhy, PickParams,
    Picked, Plan, Way,
};
use super::gate::Refusal;
use super::handed::copies_of;
use super::landing::{watch, Landing, Watched, Watching};
use super::never::{never, NeverParams};
use super::text::{shown, MAX_LINE_CHARS};
use super::traffic::Ledger;
use crate::browser::lend::TabLend;
use crate::platform::web_chooser::Chosen;

const PIECE_BYTES: usize = 1024 * 1024;
const CHOOSER_LOOKS: usize = 30;
const CHOOSER_STEP: Duration = Duration::from_millis(50);

pub(super) struct Aiming<'a> {
    pub(super) request: &'a Request<'a>,
    pub(super) lend: &'a TabLend,
    pub(super) read: &'a ControlRead,
}

pub(super) struct Aimed {
    pub(super) plan: Plan,
    listed: String,
    goal: String,
}

impl Aimed {
    pub(super) fn question_text(&self) -> String {
        question_text_of(&self.plan.stamps)
    }

    pub(super) fn fill(self, planned: &mut Planned) {
        planned.text = Some(self.listed);
        planned.option = Some(self.goal);
        planned.to = Some(planned.step.step_id.clone());
        planned.files = Some(self.plan);
    }
}

pub(super) fn picked_names(PickParams { paths, .. }: PickParams<'_>) -> Vec<String> {
    paths.iter().map(|path| shown_name_of(path)).collect()
}

fn listed_of(picked: &[Picked]) -> String {
    let files: Vec<_> = picked
        .iter()
        .map(|file| {
            json!({
                "name": file.stamp.name,
                "type": file.mime,
                "size": file.stamp.size,
                "modified": file.stamp.modified_ms,
            })
        })
        .collect();
    json!(files).to_string()
}

fn may_press(env: &Env<'_>, lend: &TabLend, chooser: &str) -> bool {
    let Ok(read) = read_again(env, lend, chooser) else {
        return false;
    };
    let Some(control) = &read.control else {
        return false;
    };
    let blocked = never(NeverParams {
        control,
        verb: Verb::Click,
        origin: &lend.origin,
        is_passkey_busy: false,
    });
    let asks = asks_under_cover(CoverParams {
        control,
        verb: Verb::Click,
        lang: &read.page.lang,
    });
    blocked.is_none() && !control.is_submit && !asks
}

struct Routing<'a> {
    lend: &'a TabLend,
    fits: &'a ActOutcome,
    is_editor: bool,
}

fn way_of(env: &Env<'_>, routing: &Routing<'_>) -> Result<Way, Refusal> {
    let Routing {
        lend,
        fits,
        is_editor,
    } = routing;
    match fits.way.as_str() {
        "chooser" if may_press(env, lend, &fits.goal) => Ok(Way::Chooser),
        "chooser" if !is_editor => Err(Refusal::NoFileField(Vec::new())),
        "chooser" | "zone" => Ok(Way::Zone),
        _ => Ok(Way::Field),
    }
}

pub(super) fn aim(env: &Env<'_>, aiming: Aiming<'_>) -> Result<Option<Aimed>, Refusal> {
    let Aiming {
        request,
        lend,
        read,
    } = aiming;
    if request.verb != Verb::Attach {
        return Ok(None);
    }
    let Some(picking) = request.files.filter(|picking| !picking.paths.is_empty()) else {
        return Err(refused(FileWhy::Missing, String::new()));
    };
    let picked = pick_all(picking).map_err(Refusal::File)?;
    let listed = listed_of(&picked);
    let fits = run_checked(
        env,
        &Script {
            op: "fits",
            reference: request.reference,
            text: &listed,
            option: "",
            to: "",
            expect: &read.bound,
            site: &lend.origin,
            is_asked: false,
        },
    )?;
    let is_editor = read
        .control
        .as_ref()
        .is_some_and(|control| control.is_editable);
    let way = way_of(
        env,
        &Routing {
            lend,
            fits: &fits,
            is_editor,
        },
    )?;
    let plan = Plan {
        way,
        is_editor,
        roots: picking.roots.clone(),
        stamps: picked.into_iter().map(|file| file.stamp).collect(),
    };
    Ok(Some(Aimed {
        plan,
        listed,
        goal: fits.goal,
    }))
}

fn refused(why: FileWhy, name: String) -> Refusal {
    Refusal::File(FileRefusal { why, name })
}

pub(super) fn refusal_of(outcome: &ActOutcome, error: &str) -> Option<Refusal> {
    let name = shown(&outcome.name, MAX_LINE_CHARS);
    match error {
        "no_file_field" => Some(Refusal::NoFileField(outcome.refs.clone())),
        "too_many" => Some(refused(FileWhy::TooManyForField, name)),
        "not_accepted" => Some(refused(FileWhy::NotTaken, name)),
        "not_dropped" => Some(refused(FileWhy::NotDropped, name)),
        _ => None,
    }
}

pub(super) struct Sending<'a> {
    pub(super) pressing: &'a Pressing<'a>,
    pub(super) lend: &'a TabLend,
}

pub(super) struct Staged<'a> {
    key: Option<&'a str>,
    site: &'a str,
    is_offered: bool,
    ledger: Ledger,
}

impl Staged<'_> {
    pub(super) fn drop_from(&self, env: &Env<'_>) {
        if self.is_offered {
            env.page.end_offer();
        }
        let Some(key) = self.key else {
            return;
        };
        let _ = env.page.run(&Script {
            op: "unstage",
            reference: "",
            text: "",
            option: "",
            to: key,
            expect: "",
            site: self.site,
            is_asked: false,
        });
    }
}

struct Pieces<'a> {
    picked: &'a [Picked],
    key: &'a str,
    site: &'a str,
}

fn stage(env: &Env<'_>, Pieces { picked, key, site }: &Pieces<'_>) -> Result<(), Refusal> {
    for (at, file) in picked.iter().enumerate() {
        for piece in file.bytes.chunks(PIECE_BYTES) {
            run_checked(
                env,
                &Script {
                    op: "stage",
                    reference: "",
                    text: &STANDARD.encode(piece),
                    option: &at.to_string(),
                    to: key,
                    expect: "",
                    site,
                    is_asked: false,
                },
            )?;
        }
    }
    Ok(())
}

pub(super) fn send<'a>(
    env: &Env<'_>,
    Sending { pressing, lend }: Sending<'a>,
) -> Result<Staged<'a>, Refusal> {
    let planned = pressing.planned;
    let site = lend.origin.as_str();
    let (Some(plan), Some(key)) = (&planned.files, planned.to.as_deref()) else {
        return Ok(Staged {
            key: None,
            site,
            is_offered: false,
            ledger: Ledger::default(),
        });
    };
    let picked = pick_again(plan).map_err(Refusal::File)?;
    let mut staged = Staged {
        key: Some(key),
        site,
        is_offered: false,
        ledger: Ledger::starting_from(&env.page.traffic()),
    };
    if plan.way == Way::Chooser {
        let paths = copies_of(&picked).ok_or(Refusal::PageDidNotAnswer)?;
        staged.is_offered = env.page.offer_files(paths);
        return match staged.is_offered {
            true => Ok(staged),
            false => Err(Refusal::PageDidNotAnswer),
        };
    }
    let pieces = Pieces {
        picked: &picked,
        key,
        site,
    };
    stage(env, &pieces)
        .and_then(|()| still_ours(env, pressing))
        .inspect_err(|_| staged.drop_from(env))?;
    Ok(staged)
}

struct Handing<'a> {
    pressing: &'a Pressing<'a>,
    site: &'a str,
    op: &'a str,
}

fn hand_over(env: &Env<'_>, Handing { pressing, site, op }: &Handing<'_>) -> Result<(), Refusal> {
    let planned = pressing.planned;
    let (Some(plan), Some(key)) = (&planned.files, planned.to.as_deref()) else {
        return Err(Refusal::PageDidNotAnswer);
    };
    let picked = pick_again(plan).map_err(Refusal::File)?;
    stage(
        env,
        &Pieces {
            picked: &picked,
            key,
            site,
        },
    )?;
    still_ours(env, pressing)?;
    run_checked(
        env,
        &Script {
            op,
            reference: &planned.reference,
            text: planned.text.as_deref().unwrap_or_default(),
            option: planned.option.as_deref().unwrap_or_default(),
            to: key,
            expect: &planned.bound,
            site,
            is_asked: pressing.ask_id.is_some(),
        },
    )
    .map(|_| ())
}

fn chosen_by(env: &Env<'_>, pressing: &Pressing<'_>) -> Result<Chosen, Refusal> {
    for _ in 0..CHOOSER_LOOKS {
        still_ours(env, pressing)?;
        let chosen = env.page.chosen();
        if chosen != Chosen::NotOpened {
            return Ok(chosen);
        }
        env.page.rest(CHOOSER_STEP);
    }
    Ok(Chosen::NotOpened)
}

pub(super) struct Settling<'a> {
    pub(super) pressing: &'a Pressing<'a>,
    pub(super) staged: Staged<'a>,
    pub(super) outcome: &'a ActOutcome,
}

pub(super) fn settle(
    env: &Env<'_>,
    Settling {
        pressing,
        staged,
        outcome,
    }: Settling<'_>,
) -> Result<Option<Landing>, Refusal> {
    let Some(plan) = &pressing.planned.files else {
        return Ok(None);
    };
    let site = staged.site;
    let mut can_try_again = plan.is_editor && outcome.way == "drop";
    if staged.is_offered {
        let chosen = chosen_by(env, pressing);
        env.page.end_offer();
        match chosen? {
            Chosen::Given => {}
            Chosen::OneOnly => return Err(refused(FileWhy::TooManyForField, String::new())),
            Chosen::NotOpened if plan.is_editor => {
                can_try_again = false;
                let op = "hand";
                hand_over(env, &Handing { pressing, site, op })?;
            }
            Chosen::NotOpened => return Err(Refusal::NoChooser),
        }
    }
    let watching = Watching {
        pressing,
        site,
        files: plan.stamps.len(),
        bytes: plan.stamps.iter().map(|stamp| stamp.size).sum(),
    };
    let mut watched = watch(env, &watching, staged.ledger)?;
    if can_try_again && matches!(watched, Watched::Nothing) {
        let op = "paste";
        let ledger = Ledger::starting_from(&env.page.traffic());
        hand_over(env, &Handing { pressing, site, op })?;
        watched = watch(env, &watching, ledger)?;
    }
    match watched {
        Watched::Unseen => Ok(None),
        Watched::Nothing => Err(refused(FileWhy::NotDropped, String::new())),
        Watched::Landed(landing) => Ok(Some(landing)),
    }
}

pub(super) fn log_tail(planned: &Planned) -> String {
    planned
        .files
        .as_ref()
        .map(|plan| format!(" files={}", plan.stamps.len()))
        .unwrap_or_default()
}
