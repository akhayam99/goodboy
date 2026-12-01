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
        let mic = mixed(&tone(4.0, 0.5), &call, 0.1);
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
}
