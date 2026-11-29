use std::f32::consts::PI;
use std::time::Instant;

use goodboy_transcribe::pipeline::{Pipeline, Window};
use goodboy_transcribe::protocol::Channel;
use goodboy_transcribe::whisper::WhisperDecoder;

const SAMPLE_RATE: f32 = 16_000.0;
const VOWELS: [[f32; 3]; 5] = [
    [730.0, 1090.0, 2440.0],
    [270.0, 2290.0, 3010.0],
    [300.0, 870.0, 2240.0],
    [530.0, 1840.0, 2480.0],
    [570.0, 840.0, 2410.0],
];

struct Resonator {
    a1: f32,
    a2: f32,
    gain: f32,
    y1: f32,
    y2: f32,
}

impl Resonator {
    fn new(frequency: f32, bandwidth: f32) -> Self {
        let radius = (-PI * bandwidth / SAMPLE_RATE).exp();
        let theta = 2.0 * PI * frequency / SAMPLE_RATE;
        Resonator {
            a1: 2.0 * radius * theta.cos(),
            a2: -radius * radius,
            gain: 1.0 - radius,
            y1: 0.0,
            y2: 0.0,
        }
    }

    fn step(&mut self, input: f32) -> f32 {
        let output = self.gain * input + self.a1 * self.y1 + self.a2 * self.y2;
        self.y2 = self.y1;
        self.y1 = output;
        output
    }
}

fn synthetic_speech(seconds: f32) -> Vec<f32> {
    let total = (seconds * SAMPLE_RATE) as usize;
    let mut samples = Vec::with_capacity(total);
    let syllable = (0.18 * SAMPLE_RATE) as usize;
    let mut phase = 0.0_f32;
    let mut index = 0_usize;
    let mut count = 0_usize;
    while index < total {
        let vowel = VOWELS[count % VOWELS.len()];
        let is_pause = count % 17 == 16;
        let length = if is_pause { syllable * 6 } else { syllable };
        let mut formants = vowel.map(|frequency| Resonator::new(frequency, 90.0));
        let pitch = 110.0 + 25.0 * ((count % 7) as f32 / 7.0);
        for position in 0..length.min(total - index) {
            let envelope = if is_pause {
                0.0
            } else {
                (PI * position as f32 / length as f32).sin().powf(0.6)
            };
            phase += pitch / SAMPLE_RATE;
            if phase >= 1.0 {
                phase -= 1.0;
            }
            let glottal = if phase < 0.08 { 1.0 } else { 0.0 };
            let voiced: f32 = formants.iter_mut().map(|f| f.step(glottal)).sum();
            samples.push(0.9 * envelope * voiced);
        }
        index += length;
        count += 1;
    }
    let peak = samples
        .iter()
        .fold(0.0_f32, |peak, sample| peak.max(sample.abs()));
    let scale = if peak > 0.0 { 0.4 / peak } else { 1.0 };
    samples.iter().map(|sample| sample * scale).collect()
}

#[repr(C)]
#[derive(Default, Clone, Copy)]
struct Timeval {
    seconds: i64,
    microseconds: i32,
}

#[repr(C)]
#[derive(Default)]
struct Usage {
    user: Timeval,
    system: Timeval,
    rest: [i64; 14],
}

extern "C" {
    fn getrusage(who: i32, usage: *mut Usage) -> i32;
}

fn cpu_seconds() -> f32 {
    let mut usage = Usage::default();
    let status = unsafe { getrusage(0, &mut usage) };
    if status != 0 {
        return 0.0;
    }
    let of = |value: Timeval| value.seconds as f32 + value.microseconds as f32 / 1_000_000.0;
    of(usage.user) + of(usage.system)
}

fn main() {
    let mut args = std::env::args().skip(1);
    let model = args.next().expect("model path");
    let windows: usize = args.next().and_then(|v| v.parse().ok()).unwrap_or(3);
    let language = args.next().unwrap_or_else(|| "en".to_string());

    let started = Instant::now();
    let decoder = WhisperDecoder::load(&model).expect("load the model");
    let load_seconds = started.elapsed().as_secs_f32();
    let mut pipeline = Pipeline::new(decoder);
    println!("load_seconds={load_seconds:.2}");

    let audio = synthetic_speech(30.0);
    let mut total_decode = 0.0_f32;
    let cpu_before = cpu_seconds();
    let wall_before = Instant::now();
    for index in 0..windows {
        let started = Instant::now();
        let output = pipeline
            .run(Window {
                channel: Channel::System,
                start_ms: index as u64 * 30_000,
                language: language.clone(),
                samples: audio.clone(),
            })
            .expect("decode");
        let seconds = started.elapsed().as_secs_f32();
        total_decode += seconds;
        println!(
            "window={index} audio_seconds=30.0 wall_seconds={seconds:.2} rtf={:.3} utterances={} chars={}",
            seconds / 30.0,
            output.utterances.len(),
            output.utterances.iter().map(|u| u.text.len()).sum::<usize>()
        );
    }
    let wall = wall_before.elapsed().as_secs_f32();
    let cpu = cpu_seconds() - cpu_before;
    println!(
        "mean_rtf={:.3} cpu_seconds={cpu:.2} wall_seconds={wall:.2} cpu_cores_busy={:.2}",
        total_decode / (windows as f32 * 30.0),
        cpu / wall
    );
}
