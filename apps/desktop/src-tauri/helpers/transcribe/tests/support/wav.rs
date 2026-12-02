use std::fs;
use std::path::Path;

use super::voice::SAMPLE_RATE as RATE;

pub fn write(path: &Path, samples: &[f32]) -> Result<(), String> {
    let bytes = samples.len() as u32 * 2;
    let mut out = Vec::with_capacity(44 + bytes as usize);
    out.extend_from_slice(b"RIFF");
    out.extend_from_slice(&(36 + bytes).to_le_bytes());
    out.extend_from_slice(b"WAVEfmt ");
    out.extend_from_slice(&16_u32.to_le_bytes());
    out.extend_from_slice(&1_u16.to_le_bytes());
    out.extend_from_slice(&1_u16.to_le_bytes());
    out.extend_from_slice(&RATE.to_le_bytes());
    out.extend_from_slice(&(RATE * 2).to_le_bytes());
    out.extend_from_slice(&2_u16.to_le_bytes());
    out.extend_from_slice(&16_u16.to_le_bytes());
    out.extend_from_slice(b"data");
    out.extend_from_slice(&bytes.to_le_bytes());
    for sample in samples {
        let value = (sample.clamp(-1.0, 1.0) * 32_767.0).round() as i16;
        out.extend_from_slice(&value.to_le_bytes());
    }
    fs::write(path, out).map_err(|error| format!("{}: {error}", path.display()))
}

fn u16_at(bytes: &[u8], at: usize) -> Option<u16> {
    bytes
        .get(at..at + 2)
        .map(|slice| u16::from_le_bytes([slice[0], slice[1]]))
}

fn u32_at(bytes: &[u8], at: usize) -> Option<u32> {
    bytes
        .get(at..at + 4)
        .map(|slice| u32::from_le_bytes([slice[0], slice[1], slice[2], slice[3]]))
}

pub fn read(path: &Path) -> Result<Vec<f32>, String> {
    let bytes = fs::read(path).map_err(|error| format!("{}: {error}", path.display()))?;
    if bytes.get(0..4) != Some(b"RIFF") || bytes.get(8..12) != Some(b"WAVE") {
        return Err(format!("{}: not a WAVE file", path.display()));
    }
    let mut at = 12;
    let mut is_format_ok = false;
    while at + 8 <= bytes.len() {
        let id = &bytes[at..at + 4];
        let size = u32_at(&bytes, at + 4).ok_or("cut short")? as usize;
        let body = at + 8;
        if id == b"fmt " {
            let kind = u16_at(&bytes, body).ok_or("cut short")?;
            let channels = u16_at(&bytes, body + 2).ok_or("cut short")?;
            let rate = u32_at(&bytes, body + 4).ok_or("cut short")?;
            let bits = u16_at(&bytes, body + 14).ok_or("cut short")?;
            is_format_ok = kind == 1 && channels == 1 && rate == RATE && bits == 16;
        }
        if id == b"data" {
            if !is_format_ok {
                return Err(format!("{}: need mono 16 kHz 16 bit PCM", path.display()));
            }
            let end = (body + size).min(bytes.len());
            let (pairs, _) = bytes[body..end].as_chunks::<2>();
            return Ok(pairs
                .iter()
                .map(|pair| i16::from_le_bytes(*pair) as f32 / 32_768.0)
                .collect());
        }
        at = body + size + (size % 2);
    }
    Err(format!("{}: no audio in the file", path.display()))
}
