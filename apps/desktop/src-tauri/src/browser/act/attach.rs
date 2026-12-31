use std::path::{Path, PathBuf};

use base64::engine::general_purpose::STANDARD;
use base64::Engine as _;
use serde_json::json;

use super::acts::{run_checked, still_ours, Env, Pressing, Request, Script};
use super::cover::{is_open_on, Cover};
use super::desk::Planned;
use super::facts::{ActOutcome, ControlRead, Verb};
use super::files::{
    pick_again, pick_all, question_text_of, shown_name_of, FileRefusal, FileWhy, PickParams,
    Picked, Plan,
};
use super::gate::Refusal;
use super::text::{shown, MAX_LINE_CHARS};
use crate::browser::lend::TabLend;
use crate::util::native_path::canonicalize;

const PIECE_BYTES: usize = 1024 * 1024;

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

fn holds_all(cover: &Cover, paths: &[PathBuf]) -> bool {
    let known: Vec<PathBuf> = cover
        .files
        .iter()
        .filter_map(|file| canonicalize(Path::new(file)).ok())
        .collect();
    paths.iter().all(|path| known.contains(path))
}

fn covered_by(
    env: &Env<'_>,
    Aiming { lend, read, .. }: &Aiming<'_>,
    picked: &[Picked],
) -> Option<String> {
    let cover = lend.cover.as_ref()?;
    let paths: Vec<PathBuf> = picked.iter().map(|file| file.stamp.path.clone()).collect();
    let is_replacing = read
        .control
        .as_ref()
        .is_some_and(|control| control.loses_text);
    let is_covered = !is_replacing
        && !lend.has_unasked_change
        && is_open_on(Some(cover), &read.page.url)
        && holds_all(cover, &paths)
        && picked.iter().all(|file| file.changed_ms <= cover.said_at)
        && !env
            .registry
            .has_attached(&lend.session_id, &cover.message, &paths);
    is_covered.then(|| cover.message.clone())
}

fn paths_of(plan: &Plan) -> Vec<PathBuf> {
    plan.stamps.iter().map(|stamp| stamp.path.clone()).collect()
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
    let plan = Plan {
        roots: picking.roots.clone(),
        covered_by: covered_by(env, &aiming, &picked),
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
}

impl Staged<'_> {
    pub(super) fn drop_from(&self, env: &Env<'_>) {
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

fn use_cover(env: &Env<'_>, lend: &TabLend, plan: &Plan) -> Result<(), Refusal> {
    let Some(message) = &plan.covered_by else {
        return Ok(());
    };
    match env
        .registry
        .note_attached(&lend.session_id, message, &paths_of(plan))
    {
        true => Ok(()),
        false => Err(Refusal::Changed),
    }
}

pub(super) fn send<'a>(
    env: &Env<'_>,
    Sending { pressing, lend }: Sending<'a>,
) -> Result<Staged<'a>, Refusal> {
    let planned = pressing.planned;
    let site = lend.origin.as_str();
    let (Some(plan), Some(key)) = (&planned.files, planned.to.as_deref()) else {
        return Ok(Staged { key: None, site });
    };
    let picked = pick_again(plan).map_err(Refusal::File)?;
    let staged = Staged {
        key: Some(key),
        site,
    };
    let pieces = Pieces {
        picked: &picked,
        key,
        site,
    };
    stage(env, &pieces)
        .and_then(|()| still_ours(env, pressing))
        .and_then(|()| use_cover(env, lend, plan))
        .inspect_err(|_| staged.drop_from(env))?;
    Ok(staged)
}

pub(super) fn log_tail(planned: &Planned) -> String {
    planned
        .files
        .as_ref()
        .map(|plan| format!(" files={}", plan.stamps.len()))
        .unwrap_or_default()
}
