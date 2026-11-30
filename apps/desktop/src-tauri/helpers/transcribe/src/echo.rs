const SYSTEM_ACTIVE_LEVEL: f32 = 0.01;
const OVERLAP_SHARE: f32 = 0.6;
const ECHO_RATIO: f32 = 0.8;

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
        overlap >= OVERLAP_SHARE && mic_sum < system_sum * ECHO_RATIO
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
