use std::path::PathBuf;

use super::measure::{floor_of, PASS_SHARE, PASS_SPAN_MS};

#[derive(Debug, Default, PartialEq, Eq)]
pub struct Options {
    pub model: Option<String>,
    pub is_stand_in: bool,
    pub wavs: Vec<(PathBuf, PathBuf)>,
    pub pieces: Vec<PathBuf>,
    pub write_to: Option<PathBuf>,
}

pub fn options_of(args: &[String]) -> Result<Options, String> {
    let mut options = Options::default();
    let mut wav: Option<PathBuf> = None;
    let mut at = 0;
    while at < args.len() {
        let flag = args[at].as_str();
        if flag == "--stand-in" {
            options.is_stand_in = true;
            at += 1;
            continue;
        }
        let Some(value) = args.get(at + 1) else {
            return Err(format!("{flag} needs a value"));
        };
        match flag {
            "--model" => options.model = Some(value.clone()),
            "--wav" => wav = Some(PathBuf::from(value)),
            "--labels" => {
                let Some(audio) = wav.take() else {
                    return Err("--labels comes after its --wav".to_string());
                };
                options.wavs.push((audio, PathBuf::from(value)));
            }
            "--pieces" => options.pieces.push(PathBuf::from(value)),
            "--write" => options.write_to = Some(PathBuf::from(value)),
            other => return Err(format!("unknown flag {other}")),
        }
        at += 2;
    }
    if wav.is_some() {
        return Err("--wav needs a --labels after it".to_string());
    }
    Ok(options)
}

#[derive(Debug, Clone, PartialEq)]
pub struct Measured {
    pub name: String,
    pub is_generated: bool,
    pub share: f32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Verdict {
    Pass,
    Fail,
    Unproven,
    StandInHolds,
    StandInBroken,
}

fn is_floor_held(measured: &Measured) -> bool {
    if !measured.is_generated {
        return true;
    }
    floor_of(&measured.name).is_none_or(|floor| measured.share >= floor)
}

pub fn verdict_of(is_stand_in: bool, measured: &[Measured]) -> Verdict {
    if is_stand_in {
        return match measured.iter().all(is_floor_held) {
            true => Verdict::StandInHolds,
            false => Verdict::StandInBroken,
        };
    }
    let gates: Vec<&Measured> = measured.iter().filter(|m| !m.is_generated).collect();
    if gates.is_empty() {
        return Verdict::Unproven;
    }
    match gates.iter().all(|m| m.share >= PASS_SHARE) {
        true => Verdict::Pass,
        false => Verdict::Fail,
    }
}

pub fn word_of(verdict: Verdict) -> &'static str {
    match verdict {
        Verdict::Pass => "PASS",
        Verdict::Fail => "FAIL",
        Verdict::Unproven => {
            "no verdict: the generated fixtures are info only, give --pieces or --wav"
        }
        Verdict::StandInHolds => "stand-in, not the real model: its floors hold",
        Verdict::StandInBroken => "stand-in, not the real model: a floor broke",
    }
}

pub fn exit_code_of(outcome: &Result<Verdict, String>) -> u8 {
    match outcome {
        Ok(Verdict::Pass) | Ok(Verdict::StandInHolds) => 0,
        Ok(Verdict::Fail) | Ok(Verdict::StandInBroken) => 1,
        Ok(Verdict::Unproven) | Err(_) => 2,
    }
}

pub fn note_of(is_stand_in: bool, measured: &Measured, span_ms: u64) -> &'static str {
    if span_ms != PASS_SPAN_MS {
        return "info";
    }
    if measured.is_generated {
        return match (is_stand_in, is_floor_held(measured)) {
            (false, _) => "info",
            (true, true) => "floor held",
            (true, false) => "under its floor",
        };
    }
    match (is_stand_in, measured.share >= PASS_SHARE) {
        (true, _) => "info",
        (false, true) => "pass",
        (false, false) => "below the pass number",
    }
}
