mod support;

use std::path::PathBuf;
use std::rc::Rc;

use goodboy_transcribe::diarize::session::Embedder;
use support::fixtures::{speaker_a_b, you_vs_call};
use support::measure::{
    check, load, measure, save, spans_of, Fixture, Said, Score, PASS_SHARE, PASS_SPAN_MS,
    SPAN_LENGTHS_MS,
};
use support::standin::Cepstrum;
use support::voice::{say, Random, Voice};
use support::{pieces, wav};

const YOU_VS_CALL_FLOOR: f32 = 0.95;
const SPEAKER_A_B_FLOOR: f32 = 0.65;
const PIECES_FLOOR: f32 = 0.70;

fn standin() -> Rc<dyn Embedder> {
    Rc::new(Cepstrum::trained_on_a_population())
}

fn scores_of(fixture: &Fixture) -> Vec<Score> {
    let embedder = standin();
    SPAN_LENGTHS_MS
        .iter()
        .map(|span_ms| measure(&embedder, fixture, *span_ms).expect("the fixture clusters"))
        .collect()
}

fn share_at(fixture: &Fixture, span_ms: u64) -> f32 {
    let score = measure(&standin(), fixture, span_ms).expect("the fixture clusters");
    eprintln!(
        "{} {} ms: {}/{} = {:.3}",
        fixture.name,
        span_ms,
        score.right,
        score.spans,
        score.share()
    );
    score.share()
}

fn scratch(name: &str) -> PathBuf {
    let folder =
        std::env::temp_dir().join(format!("goodboy-measure-{name}-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&folder);
    std::fs::create_dir_all(&folder).expect("a scratch folder");
    folder
}

#[test]
fn the_pass_number_is_written_down_and_does_not_move() {
    assert_eq!(PASS_SHARE, 0.90);
    assert_eq!(PASS_SPAN_MS, 2_000);
    assert_eq!(SPAN_LENGTHS_MS, [1_000, 2_000, 3_000]);
}

#[test]
fn each_fixture_is_a_call_long_enough_to_measure_with_two_named_voices() {
    for (fixture, names) in [
        (you_vs_call(), ["You", "Call"]),
        (speaker_a_b(), ["Speaker A", "Speaker B"]),
    ] {
        assert_eq!(fixture.labels.speakers, names);
        assert!(fixture.audio.len() > 16_000 * 60, "{}", fixture.name);
        assert!(check(&fixture).is_ok(), "{}", fixture.name);
        let scores = scores_of(&fixture);
        assert!(scores[1].spans >= 40, "{} spans", scores[1].spans);
    }
}

#[test]
fn a_span_stays_inside_one_utterance_and_the_remainder_is_dropped() {
    let said = [
        Said {
            start_ms: 1_000,
            end_ms: 6_500,
            who: 0,
        },
        Said {
            start_ms: 8_000,
            end_ms: 9_500,
            who: 1,
        },
    ];
    let spans = spans_of(&said, 2_000);
    assert_eq!(
        spans
            .iter()
            .map(|span| (span.start_ms, span.who))
            .collect::<Vec<_>>(),
        vec![(1_000, 0), (3_000, 0)]
    );
    assert!(spans
        .iter()
        .all(|span| span.end_ms - span.start_ms == 2_000));
}

#[test]
fn you_vs_call_meets_its_floor_on_two_second_spans() {
    let share = share_at(&you_vs_call(), PASS_SPAN_MS);
    assert!(share >= YOU_VS_CALL_FLOOR, "{share}");
}

#[test]
fn speaker_a_b_meets_its_floor_on_two_second_spans() {
    let share = share_at(&speaker_a_b(), PASS_SPAN_MS);
    assert!(share >= SPEAKER_A_B_FLOOR, "{share}");
}

#[test]
fn a_fixture_written_to_disk_and_read_back_scores_the_same() {
    let folder = scratch("roundtrip");
    let fixture = you_vs_call();
    save(&fixture, &folder).expect("saves");
    let back = load(
        &folder.join("you_vs_call.wav"),
        &folder.join("you_vs_call.json"),
    )
    .expect("loads");
    assert_eq!(back.labels, fixture.labels);
    assert_eq!(back.audio.len(), fixture.audio.len());
    let embedder = standin();
    let before = measure(&embedder, &fixture, PASS_SPAN_MS).expect("scores");
    let after = measure(&embedder, &back, PASS_SPAN_MS).expect("scores");
    assert_eq!(before, after);
    let _ = std::fs::remove_dir_all(&folder);
}

#[test]
fn a_file_that_is_not_mono_16_khz_or_a_label_outside_the_audio_is_refused() {
    let folder = scratch("refused");
    std::fs::write(folder.join("bad.wav"), b"not audio").expect("writes");
    std::fs::write(
        folder.join("bad.json"),
        r#"{"speakers":["You","Call"],"said":[]}"#,
    )
    .expect("writes");
    assert!(load(&folder.join("bad.wav"), &folder.join("bad.json")).is_err());

    let mut fixture = you_vs_call();
    fixture.labels.said[0].who = 5;
    assert!(check(&fixture).is_err());
    let mut fixture = you_vs_call();
    fixture.labels.said[0].end_ms = 10_000_000;
    assert!(check(&fixture).is_err());
    let _ = std::fs::remove_dir_all(&folder);
}

#[test]
fn pieces_named_by_speaker_assemble_into_a_labelled_call_that_is_measured() {
    let folder = scratch("pieces");
    let mut random = Random(5);
    let owner = Voice {
        pitch_hz: 105.0,
        tract: 1.0,
    };
    let guest = Voice {
        pitch_hz: 210.0,
        tract: 1.3,
    };
    for index in 0..10 {
        let (who, voice) = if index % 2 == 0 {
            ("you", owner)
        } else {
            ("call", guest)
        };
        let mut samples = vec![0.0; 8_000];
        samples.extend(say(voice, 6.0, &mut random));
        samples.extend(vec![0.0; 8_000]);
        wav::write(
            &folder.join(format!("{:02}_{who}.wav", index + 1)),
            &samples,
        )
        .expect("writes");
    }
    let fixture = pieces::from_folder(&folder, "pieces").expect("assembles");
    assert_eq!(fixture.labels.speakers, ["you", "call"]);
    assert_eq!(fixture.labels.said.len(), 10);
    assert!(fixture.labels.said.iter().all(|line| {
        line.end_ms - line.start_ms >= 5_900 && line.end_ms - line.start_ms <= 6_100
    }));
    assert!(check(&fixture).is_ok());
    let share = share_at(&fixture, PASS_SPAN_MS);
    assert!(share >= PIECES_FLOOR, "{share}");
    let _ = std::fs::remove_dir_all(&folder);
}

#[test]
fn a_piece_without_a_speaker_in_its_name_is_refused() {
    let folder = scratch("unnamed");
    wav::write(&folder.join("take.wav"), &[0.5; 16_000]).expect("writes");
    assert!(pieces::from_folder(&folder, "pieces").is_err());
    let _ = std::fs::remove_dir_all(&folder);
}
