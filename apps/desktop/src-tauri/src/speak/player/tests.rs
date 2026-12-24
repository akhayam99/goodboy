use std::sync::mpsc::{channel, Receiver};
use std::sync::Arc;
use std::time::Duration;

use super::{Format, Played, Player, ROOM_SAMPLES};

const MONO: Format = Format {
    channels: 1,
    rate: 24_000,
};
const DELAY: Duration = Duration::from_millis(12);

fn player() -> (Arc<Player>, Receiver<Played>) {
    let (sender, played) = channel();
    let player = Player::new(Box::new(move |event| {
        let _ = sender.send(event);
    }));
    (Arc::new(player), played)
}

fn pulled(player: &Player, frames: usize, format: Format) -> Vec<f32> {
    let mut out = vec![9.0; frames * format.channels];
    player.fill(&mut out, format, DELAY);
    out
}

fn ramp(count: usize) -> Vec<f32> {
    (0..count).map(|index| index as f32 / 1_000.0).collect()
}

#[test]
fn a_line_at_the_device_rate_plays_sample_for_sample() {
    let (player, played) = player();
    player.begin(1, "main");
    assert!(player.push(1, &ramp(8)));
    player.end(1);
    assert_eq!(pulled(&player, 8, MONO), ramp(8));
    assert_eq!(played.try_recv(), Ok(Played::Started { line: 1 }));
    assert_eq!(
        played.try_recv(),
        Ok(Played::Drained {
            line: 1,
            delay: DELAY + Duration::from_secs_f64(8.0 / 24_000.0)
        })
    );
    assert!(played.try_recv().is_err());
}

#[test]
fn a_device_at_twice_the_rate_gets_twice_the_samples_on_the_same_line() {
    let (player, _played) = player();
    player.begin(1, "main");
    player.push(1, &ramp(100));
    player.end(1);
    let fast = Format {
        channels: 1,
        rate: 48_000,
    };
    let out = pulled(&player, 220, fast);
    for (index, value) in out.iter().take(190).enumerate().skip(2) {
        let expected = index as f32 / 2_000.0;
        assert!((value - expected).abs() < 1e-4, "{index}: {value}");
    }
    assert_eq!(&out[200..], &[0.0; 20]);
}

#[test]
fn a_device_at_44100_plays_a_steady_tone_at_its_level() {
    let (player, _played) = player();
    player.begin(1, "main");
    player.push(1, &[0.5; 2_400]);
    let cd = Format {
        channels: 1,
        rate: 44_100,
    };
    let out = pulled(&player, 4_000, cd);
    assert!(out[4..4_000].iter().all(|value| (value - 0.5).abs() < 1e-6));
}

#[test]
fn every_channel_of_the_device_gets_the_voice() {
    let (player, _played) = player();
    player.begin(1, "main");
    player.push(1, &[0.25; 6]);
    player.end(1);
    let stereo = Format {
        channels: 2,
        rate: 24_000,
    };
    assert_eq!(pulled(&player, 3, stereo), vec![0.25; 6]);
}

#[test]
fn pieces_of_another_line_are_dropped_by_their_id() {
    let (player, _played) = player();
    player.begin(2, "main");
    assert!(!player.push(1, &[0.9; 8]));
    assert!(player.push(2, &[0.1; 8]));
    player.end(2);
    assert_eq!(pulled(&player, 8, MONO), vec![0.1; 8]);
}

#[test]
fn pieces_after_the_end_of_a_line_are_dropped() {
    let (player, _played) = player();
    player.begin(1, "main");
    player.push(1, &[0.1; 4]);
    player.end(1);
    assert!(!player.push(1, &[0.9; 4]));
}

#[test]
fn silence_drops_the_queue_at_once_and_says_nothing_was_played() {
    let (player, played) = player();
    player.begin(1, "main");
    player.push(1, &[0.5; 48_000]);
    assert_eq!(pulled(&player, 240, MONO), vec![0.5; 240]);
    player.silence();
    assert_eq!(pulled(&player, 240, MONO), vec![0.0; 240]);
    assert!(!player.push(1, &[0.5; 240]));
    assert_eq!(pulled(&player, 240, MONO), vec![0.0; 240]);
    assert_eq!(played.try_recv(), Ok(Played::Started { line: 1 }));
    assert!(played.try_recv().is_err());
}

#[test]
fn only_the_window_that_owns_the_line_silences_it() {
    let (player, _played) = player();
    player.begin(1, "main");
    player.push(1, &[0.5; 480]);
    assert!(!player.silence_for("second"));
    assert_eq!(pulled(&player, 240, MONO), vec![0.5; 240]);
    assert!(player.silence_for("main"));
    assert_eq!(pulled(&player, 240, MONO), vec![0.0; 240]);
    assert!(!player.silence_for("main"));
}

#[test]
fn a_line_with_nothing_to_say_is_drained_when_it_ends() {
    let (player, played) = player();
    player.begin(1, "main");
    player.end(1);
    assert_eq!(
        played.try_recv(),
        Ok(Played::Drained {
            line: 1,
            delay: Duration::ZERO
        })
    );
    pulled(&player, 8, MONO);
    assert!(played.try_recv().is_err());
}

#[test]
fn a_line_is_drained_only_when_its_last_sample_was_pulled() {
    let (player, played) = player();
    player.begin(1, "main");
    player.push(1, &[0.5; 480]);
    player.end(1);
    pulled(&player, 240, MONO);
    assert_eq!(played.try_recv(), Ok(Played::Started { line: 1 }));
    assert!(played.try_recv().is_err());
    pulled(&player, 239, MONO);
    assert!(played.try_recv().is_err());
    pulled(&player, 1, MONO);
    assert!(matches!(played.try_recv(), Ok(Played::Drained { .. })));
}

#[test]
fn a_gap_in_a_line_is_silence_and_the_line_goes_on() {
    let (player, played) = player();
    player.begin(1, "main");
    player.push(1, &[0.5; 10]);
    let out = pulled(&player, 20, MONO);
    assert_eq!(&out[..8], &[0.5; 8]);
    assert_eq!(&out[8..], &[0.0; 12]);
    assert_eq!(played.try_recv(), Ok(Played::Started { line: 1 }));
    assert!(played.try_recv().is_err());
    player.push(1, &[0.5; 10]);
    player.end(1);
    assert_eq!(pulled(&player, 12, MONO), vec![0.5; 12]);
    assert!(matches!(played.try_recv(), Ok(Played::Drained { .. })));
}

#[test]
fn the_reader_waits_while_two_seconds_are_queued_and_goes_on_when_they_play() {
    let (player, _played) = player();
    player.begin(1, "main");
    player.push(1, &vec![0.1; ROOM_SAMPLES]);
    let (sender, passed) = channel();
    let waiter = Arc::clone(&player);
    std::thread::spawn(move || {
        waiter.wait_for_room();
        let _ = sender.send(());
    });
    assert!(passed.recv_timeout(Duration::from_millis(150)).is_err());
    pulled(&player, 240, MONO);
    assert!(passed.recv_timeout(Duration::from_secs(5)).is_ok());
}

#[test]
fn the_reader_never_waits_when_no_line_is_spoken() {
    let (player, _played) = player();
    player.wait_for_room();
    player.begin(1, "main");
    player.push(1, &vec![0.1; ROOM_SAMPLES]);
    player.silence();
    player.wait_for_room();
}

#[test]
fn the_player_says_when_its_last_sound_leaves_the_device() {
    let (player, _played) = player();
    assert_eq!(player.ms_to_quiet(), None);
    player.begin(1, "main");
    pulled(&player, 240, MONO);
    assert_eq!(player.ms_to_quiet(), None);
    player.push(1, &[0.5; 2_400]);
    let mut out = vec![0.0; 240];
    player.fill(&mut out, MONO, Duration::from_secs(60));
    player.silence();
    let left = player.ms_to_quiet().expect("a sound was played");
    assert!((50_000..=60_010).contains(&left), "{left}");
    player.fill(&mut out, MONO, Duration::from_secs(600));
    assert!(player.ms_to_quiet().expect("a sound was played") <= left);
}

#[test]
fn a_sound_that_left_the_device_counts_back_from_now() {
    let (player, _played) = player();
    player.begin(1, "main");
    player.push(1, &[0.5; 480]);
    let mut out = vec![0.0; 24];
    player.fill(&mut out, MONO, Duration::ZERO);
    std::thread::sleep(Duration::from_millis(30));
    assert!(player.ms_to_quiet().expect("a sound was played") < 0);
}
