use std::fs;
use std::path::Path;

use super::measure::{Fixture, Labels, Said};
use super::wav;

const GAP_MS: u64 = 600;
const QUIET: f32 = 0.005;

fn trimmed(samples: &[f32]) -> &[f32] {
    let first = samples.iter().position(|value| value.abs() >= QUIET);
    let last = samples.iter().rposition(|value| value.abs() >= QUIET);
    match (first, last) {
        (Some(first), Some(last)) => &samples[first..=last],
        _ => &[],
    }
}

fn speaker_of(stem: &str) -> Option<&str> {
    stem.split_once('_').map(|(_, name)| name)
}

pub fn from_folder(folder: &Path, name: &str) -> Result<Fixture, String> {
    let mut paths: Vec<_> = fs::read_dir(folder)
        .map_err(|error| format!("{}: {error}", folder.display()))?
        .filter_map(|entry| entry.ok().map(|entry| entry.path()))
        .filter(|path| path.extension().is_some_and(|extension| extension == "wav"))
        .collect();
    paths.sort();
    let mut audio: Vec<f32> = Vec::new();
    let mut speakers: Vec<String> = Vec::new();
    let mut said = Vec::new();
    for path in paths {
        let stem = path
            .file_stem()
            .map(|stem| stem.to_string_lossy().to_string())
            .unwrap_or_default();
        let Some(who) = speaker_of(&stem) else {
            return Err(format!("{stem}: name pieces like 01_you.wav"));
        };
        let index = match speakers.iter().position(|known| known == who) {
            Some(index) => index,
            None => {
                speakers.push(who.to_string());
                speakers.len() - 1
            }
        };
        let piece = wav::read(&path)?;
        let heard = trimmed(&piece);
        if heard.is_empty() {
            return Err(format!("{stem}: the piece is silent"));
        }
        audio.extend(vec![0.0; (GAP_MS * 16) as usize]);
        let start_ms = audio.len() as u64 / 16;
        audio.extend_from_slice(heard);
        said.push(Said {
            start_ms,
            end_ms: audio.len() as u64 / 16,
            who: index,
        });
    }
    Ok(Fixture {
        name: name.to_string(),
        audio,
        labels: Labels { speakers, said },
    })
}
