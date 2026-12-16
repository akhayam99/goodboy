const SYSTEM_ACTIVE_LEVEL: f32 = 0.01;
const OVERLAP_SHARE: f32 = 0.6;
const ECHO_RATIO: f32 = 0.8;
const MIC_ACTIVE_LEVEL: f32 = 0.01;
const MAX_LAG_FRAMES: usize = 15;
const MIN_TRACKED_FRAMES: usize = 25;
const TRACKING_CORRELATION: f32 = 0.85;
const MIN_SWING: f32 = 0.15;

fn correlation(pairs: &[(f32, f32)]) -> f32 {
    let count = pairs.len() as f32;
    let mic_mean = pairs.iter().map(|(mic, _)| mic).sum::<f32>() / count;
    let system_mean = pairs.iter().map(|(_, system)| system).sum::<f32>() / count;
    let mut covariance = 0.0_f32;
    let mut mic_variance = 0.0_f32;
    let mut system_variance = 0.0_f32;
    for (mic, system) in pairs {
        let mic_gap = mic - mic_mean;
        let system_gap = system - system_mean;
        covariance += mic_gap * system_gap;
        mic_variance += mic_gap * mic_gap;
        system_variance += system_gap * system_gap;
    }
    let mic_swing = (mic_variance / count).sqrt() / mic_mean;
    let system_swing = (system_variance / count).sqrt() / system_mean.max(f32::EPSILON);
    if mic_swing < MIN_SWING || system_swing < MIN_SWING {
        return 0.0;
    }
    covariance / (mic_variance * system_variance).sqrt()
}

#[derive(Default)]
pub struct EchoGate {
    system: Vec<f32>,
}

impl EchoGate {
    pub fn reset(&mut self) {
        self.system.clear();
    }

    pub fn record_system(&mut self, start_frame: usize, levels: &[f32]) {
        let end = start_frame + levels.len();
        if self.system.len() < end {
            self.system.resize(end, 0.0);
        }
        self.system[start_frame..end].copy_from_slice(levels);
    }

    pub fn is_echo(&self, start_frame: usize, mic_levels: &[f32]) -> bool {
        let mut active = 0_usize;
        let mut system_sum = 0.0_f32;
        let mut mic_sum = 0.0_f32;
        for (offset, mic) in mic_levels.iter().enumerate() {
            let system = self
                .system
                .get(start_frame + offset)
                .copied()
                .unwrap_or(0.0);
            if system > SYSTEM_ACTIVE_LEVEL {
                active += 1;
                system_sum += system;
                mic_sum += mic;
            }
        }
        if mic_levels.is_empty() || active == 0 {
            return false;
        }
        let overlap = active as f32 / mic_levels.len() as f32;
        if overlap < OVERLAP_SHARE {
            return false;
        }
        mic_sum < system_sum * ECHO_RATIO || self.is_tracking(start_frame, mic_levels)
    }

    fn is_tracking(&self, start_frame: usize, mic_levels: &[f32]) -> bool {
        (0..=MAX_LAG_FRAMES).any(|lag| {
            let pairs: Vec<(f32, f32)> = mic_levels
                .iter()
                .enumerate()
                .filter(|(_, mic)| **mic > MIC_ACTIVE_LEVEL)
                .filter_map(|(offset, mic)| {
                    let at = (start_frame + offset).checked_sub(lag)?;
                    Some((*mic, self.system.get(at).copied().unwrap_or(0.0)))
                })
                .collect();
            pairs.len() >= MIN_TRACKED_FRAMES && correlation(&pairs) >= TRACKING_CORRELATION
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::vad::frame_levels;
    use crate::vad::test_support::{hiss, silence, tone};

    fn gate_with_call(call: &[f32]) -> EchoGate {
        let mut gate = EchoGate::default();
        gate.record_system(0, &frame_levels(call));
        gate
    }

    fn mixed(own: &[f32], echo: &[f32], echo_gain: f32) -> Vec<f32> {
        let len = own.len().max(echo.len());
        (0..len)
            .map(|index| {
                own.get(index).copied().unwrap_or(0.0)
                    + echo_gain * echo.get(index).copied().unwrap_or(0.0)
            })
            .collect()
    }

    #[test]
    fn speakers_on_the_call_leaking_into_the_mic_is_echo() {
        let call = tone(4.0, 0.3);
        let mic = mixed(&hiss(4.0, 0.004), &call, 0.35);
        let gate = gate_with_call(&call);
        assert!(gate.is_echo(0, &frame_levels(&mic)));
    }

    #[test]
    fn my_own_voice_while_the_call_is_quiet_is_kept() {
        let call = silence(4.0);
        let mic = tone(4.0, 0.2);
        let gate = gate_with_call(&call);
        assert!(!gate.is_echo(0, &frame_levels(&mic)));
    }

    #[test]
    fn talking_over_the_call_is_kept() {
        let call = tone(4.0, 0.3);
        let mic = mixed(&own_voice(4.0, 0.5), &call, 0.1);
        let gate = gate_with_call(&call);
        assert!(!gate.is_echo(0, &frame_levels(&mic)));
    }

    fn modulated(seconds: f32, amplitude: f32, period_seconds: f32) -> Vec<f32> {
        tone(seconds, amplitude)
            .into_iter()
            .enumerate()
            .map(|(index, sample)| {
                let time = index as f32 / 16_000.0;
                let swing = 0.5 + 0.5 * (std::f32::consts::TAU * time / period_seconds).sin();
                sample * (0.15 + 0.85 * swing)
            })
            .collect()
    }

    fn own_voice(seconds: f32, amplitude: f32) -> Vec<f32> {
        (0..(seconds * 16_000.0) as usize)
            .map(|index| {
                let time = index as f32 / 16_000.0;
                let syllable = 0.55 - 0.45 * (std::f32::consts::TAU * 5.3 * time).cos();
                amplitude * syllable * (std::f32::consts::TAU * 180.0 * time).sin()
            })
            .collect()
    }

    fn bursts(parts: &[(f32, f32)]) -> Vec<f32> {
        parts
            .iter()
            .flat_map(|(seconds, amplitude)| tone(*seconds, *amplitude))
            .collect()
    }

    fn delayed(samples: &[f32], seconds: f32, gain: f32) -> Vec<f32> {
        let mut out = silence(seconds);
        out.extend(samples.iter().map(|sample| sample * gain));
        out
    }

    #[test]
    fn loud_bleed_that_follows_the_call_with_a_short_delay_is_echo() {
        let call = modulated(6.0, 0.3, 0.7);
        let mic = mixed(&hiss(6.2, 0.004), &delayed(&call, 0.1, 1.1), 1.0);
        let levels = frame_levels(&mic);
        let level_sum: f32 = levels.iter().sum();
        let call_sum: f32 = frame_levels(&call).iter().sum();
        assert!(level_sum >= call_sum * ECHO_RATIO);
        let gate = gate_with_call(&call);
        assert!(gate.is_echo(0, &levels));
    }

    #[test]
    fn my_voice_over_a_moving_call_is_kept_when_it_does_not_follow_the_call() {
        let call = modulated(6.0, 0.3, 0.7);
        let own = modulated(6.0, 0.5, 1.3);
        let mic = mixed(&own, &call, 0.1);
        let gate = gate_with_call(&call);
        assert!(!gate.is_echo(0, &frame_levels(&mic)));
    }

    #[test]
    fn my_voice_that_fills_the_pauses_of_the_call_is_kept() {
        let call = bursts(&[
            (0.8, 0.3),
            (0.7, 0.0),
            (1.6, 0.3),
            (0.8, 0.0),
            (1.6, 0.3),
            (0.5, 0.0),
        ]);
        let own = bursts(&[
            (0.8, 0.0),
            (0.7, 0.4),
            (1.6, 0.0),
            (0.8, 0.4),
            (1.6, 0.0),
            (0.5, 0.4),
        ]);
        let mic = mixed(&own, &delayed(&call, 0.1, 0.9), 1.0);
        let gate = gate_with_call(&call);
        assert!(!gate.is_echo(0, &frame_levels(&mic)));
    }

    #[test]
    fn a_range_the_call_channel_never_reached_is_kept() {
        let gate = gate_with_call(&tone(1.0, 0.3));
        assert!(!gate.is_echo(500, &frame_levels(&tone(2.0, 0.1))));
    }

    #[test]
    fn a_reset_forgets_the_call() {
        let call = tone(4.0, 0.3);
        let mic = mixed(&hiss(4.0, 0.004), &call, 0.35);
        let mut gate = gate_with_call(&call);
        gate.reset();
        assert!(!gate.is_echo(0, &frame_levels(&mic)));
    }

    fn irregular(len: usize, seed: u32) -> Vec<f32> {
        let mut state = seed.wrapping_mul(2_654_435_761).wrapping_add(1);
        (0..len)
            .map(|_| {
                state = state.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
                0.1 + 0.4 * ((state >> 8) & 0xffff) as f32 / 65_535.0
            })
            .collect()
    }

    fn smooth(levels: &[f32], width: usize) -> Vec<f32> {
        (0..levels.len())
            .map(|index| {
                let from = index.saturating_sub(width - 1);
                let window = &levels[from..=index];
                window.iter().sum::<f32>() / window.len() as f32
            })
            .collect()
    }

    fn gate_with_levels(levels: &[f32]) -> EchoGate {
        let mut gate = EchoGate::default();
        gate.record_system(0, levels);
        gate
    }

    fn following(system: &[f32], start: usize, len: usize, lag: usize) -> Vec<f32> {
        (0..len)
            .map(|offset| 1.2 * system[start + offset - lag])
            .collect()
    }

    #[test]
    fn tracking_needs_twenty_five_active_frames() {
        let system = irregular(100, 7);
        let gate = gate_with_levels(&system);
        assert!(gate.is_echo(30, &following(&system, 30, MIN_TRACKED_FRAMES, 0)));
        assert!(!gate.is_echo(30, &following(&system, 30, MIN_TRACKED_FRAMES - 1, 0)));
    }

    #[test]
    fn frames_under_the_mic_level_floor_are_not_counted() {
        let system = irregular(100, 7);
        let gate = gate_with_levels(&system);
        let mut quiet_tail = following(&system, 30, MIN_TRACKED_FRAMES + 1, 0);
        quiet_tail[MIN_TRACKED_FRAMES] = MIC_ACTIVE_LEVEL * 0.99;
        assert!(gate.is_echo(30, &quiet_tail));
        let mut quiet_inside = following(&system, 30, MIN_TRACKED_FRAMES, 0);
        quiet_inside[12] = MIC_ACTIVE_LEVEL * 0.99;
        assert!(!gate.is_echo(30, &quiet_inside));
    }

    #[test]
    fn tracking_reaches_fifteen_frames_of_delay_and_not_sixteen() {
        let system = irregular(120, 11);
        let gate = gate_with_levels(&system);
        assert!(gate.is_echo(40, &following(&system, 40, 40, MAX_LAG_FRAMES)));
        assert!(!gate.is_echo(40, &following(&system, 40, 40, MAX_LAG_FRAMES + 1)));
    }

    fn with_swing(seed: u32, swing: f32) -> Vec<f32> {
        let raw = irregular(40, seed);
        let mean = raw.iter().sum::<f32>() / raw.len() as f32;
        let spread =
            (raw.iter().map(|level| (level - mean).powi(2)).sum::<f32>() / raw.len() as f32).sqrt();
        raw.iter()
            .map(|level| 0.2 + 0.2 * swing * (level - mean) / spread)
            .collect()
    }

    #[test]
    fn tracking_needs_both_envelopes_to_swing_fifteen_percent() {
        let flat = with_swing(5, MIN_SWING * 0.95);
        let moving = with_swing(5, MIN_SWING * 1.05);
        let flat_gate = gate_with_levels(&flat);
        let moving_gate = gate_with_levels(&moving);
        let scale = |levels: &[f32]| levels.iter().map(|level| level * 1.2).collect::<Vec<f32>>();
        assert!(!flat_gate.is_echo(0, &scale(&flat)));
        assert!(moving_gate.is_echo(0, &scale(&moving)));
    }

    fn correlated_pairs(share: f32) -> Vec<(f32, f32)> {
        let other = (1.0 - share * share).sqrt();
        (0..28)
            .map(|index| {
                let sign = if index % 2 == 0 { 1.0 } else { -1.0 };
                let cross = if (index / 2) % 2 == 0 { 1.0 } else { -1.0 };
                (0.5 + 0.2 * sign, 0.5 + 0.2 * (share * sign + other * cross))
            })
            .collect()
    }

    #[test]
    fn a_correlation_just_under_the_bar_is_not_tracking() {
        assert!(
            correlation(&correlated_pairs(TRACKING_CORRELATION + 0.01)) >= TRACKING_CORRELATION
        );
        assert!(correlation(&correlated_pairs(TRACKING_CORRELATION - 0.01)) < TRACKING_CORRELATION);
    }

    #[test]
    fn my_own_envelope_never_tracks_the_call_at_any_lag() {
        for seed in 0..40 {
            let system = smooth(&irregular(120, seed), 4);
            let own: Vec<f32> = smooth(&irregular(120, seed + 1_000), 4)
                .iter()
                .map(|level| level * 1.5)
                .collect();
            let gate = gate_with_levels(&system);
            assert!(!gate.is_echo(30, &own[30..80]), "seed {seed}");
        }
    }
}
