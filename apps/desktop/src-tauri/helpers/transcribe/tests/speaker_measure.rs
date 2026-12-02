mod support;

use std::path::PathBuf;
use std::rc::Rc;

use goodboy_transcribe::diarize::cluster::Turn;
use goodboy_transcribe::diarize::session::Embedder;
use support::cli::{exit_code_of, note_of, options_of, verdict_of, word_of, Measured, Verdict};
use support::fixtures::{speaker_a_b, you_alone, you_vs_call, you_vs_room};
use support::measure::{
    check, floor_of, load, measure, measure_room, right_of, save, spans_of, tally, Fixture,
    RoomScore, Said, Score, OWNER_KEPT_FLOOR, PASS_SHARE, PASS_SPAN_MS, PINNED, ROOM_FOUND_FLOOR,
    SPAN_LENGTHS_MS,
};
use support::standin::Cepstrum;
use support::voice::{say, Random, Voice, SAMPLES_PER_MS, SAMPLE_RATE};
use support::{pieces, wav};

const PIECES_FLOOR: f32 = 0.70;

fn floor(name: &str) -> f32 {
    floor_of(name).expect("a fixture with a floor")
}

fn strings(args: &[&str]) -> Vec<String> {
    args.iter().map(|arg| arg.to_string()).collect()
}

fn measured(name: &str, is_generated: bool, share: f32) -> Measured {
    Measured {
        name: name.to_string(),
        is_generated,
        share,
    }
}

fn said(start_ms: u64, end_ms: u64, who: usize) -> Said {
    Said {
        start_ms,
        end_ms,
        who,
    }
}

fn turn(start_ms: u64, end_ms: u64, speaker: u8) -> Turn {
    Turn {
        start_ms,
        end_ms,
        speaker,
    }
}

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
    assert!(share >= floor("you_vs_call"), "{share}");
}

#[test]
fn speaker_a_b_meets_its_floor_on_two_second_spans() {
    let share = share_at(&speaker_a_b(), PASS_SPAN_MS);
    assert!(share >= floor("speaker_a_b"), "{share}");
}

#[test]
fn every_pinned_cell_keeps_at_least_the_spans_it_got_right() {
    let embedder = standin();
    for pin in &PINNED {
        let fixture = if pin.name == "you_vs_call" {
            you_vs_call()
        } else {
            speaker_a_b()
        };
        let score = measure(&embedder, &fixture, pin.span_ms).expect("the fixture clusters");
        assert_eq!(score.spans, pin.spans, "{} {} ms", pin.name, pin.span_ms);
        assert!(
            score.right >= pin.right,
            "{} {} ms: {} of {} under the pinned {}",
            pin.name,
            pin.span_ms,
            score.right,
            score.spans,
            pin.right
        );
    }
}

#[test]
fn you_vs_call_never_drops_below_what_it_scored_before_the_room_work() {
    let embedder = standin();
    for (span_ms, was_right) in [(1_000, 48), (2_000, 47), (3_000, 28)] {
        let score = measure(&embedder, &you_vs_call(), span_ms).expect("clusters");
        assert!(score.right >= was_right, "{span_ms} ms: {}", score.right);
    }
}

#[test]
fn two_guests_on_the_call_split_better_than_before_at_every_span_length() {
    let embedder = standin();
    for (span_ms, was_right) in [(1_000, 55), (2_000, 30), (3_000, 15)] {
        let score = measure(&embedder, &speaker_a_b(), span_ms).expect("clusters");
        assert!(score.right > was_right, "{span_ms} ms: {}", score.right);
    }
}

#[test]
fn a_colleague_on_the_mic_is_room_and_the_owner_is_never_room() {
    let score = measure_room(&standin(), &you_vs_room());
    eprintln!(
        "you_vs_room: owner kept {:.3}, room found {:.3}",
        score.owner_share(),
        score.room_share()
    );
    assert!(score.owner_ms > score.room_ms);
    assert!(score.room_ms >= 20_000);
    assert!(score.owner_share() >= OWNER_KEPT_FLOOR);
    assert!(score.room_share() >= ROOM_FOUND_FLOOR);
}

#[test]
fn a_mic_with_only_the_owner_gets_no_room_at_all() {
    let score = measure_room(&standin(), &you_alone());
    assert_eq!(score.room_ms, 0);
    assert_eq!(score.owner_kept_ms, score.owner_ms);
}

#[test]
fn before_the_room_work_every_mic_line_was_you_so_a_colleague_was_never_found() {
    let score = measure_room(&standin(), &you_vs_room());
    let before = RoomScore {
        room_found_ms: 0,
        ..score
    };
    assert_eq!(before.room_share(), 0.0);
    assert!(score.room_share() > before.room_share());
}

#[test]
fn the_rate_constants_agree_so_a_rename_cannot_drift_them() {
    assert_eq!(SAMPLE_RATE as u64, SAMPLES_PER_MS * 1_000);
    assert_eq!(support::voice::RATE, SAMPLE_RATE as f32);
}

#[test]
fn a_fixture_is_built_once_and_every_call_gets_the_same_audio() {
    let first = you_vs_call();
    let second = you_vs_call();
    assert_eq!(first.audio, second.audio);
    assert!(first.is_generated);
    assert_eq!(speaker_a_b().audio, speaker_a_b().audio);
}

#[test]
fn voices_take_the_assignment_with_the_most_spans_whatever_their_order() {
    let table = vec![vec![5, 6], vec![0, 10]];
    assert_eq!(right_of(&table), 15);
    let swapped = vec![vec![0, 10], vec![5, 6]];
    assert_eq!(right_of(&swapped), 15);
}

#[test]
fn two_voices_that_share_the_best_cluster_still_get_one_each() {
    let table = vec![vec![9, 8, 0], vec![9, 0, 1], vec![0, 0, 7]];
    assert_eq!(right_of(&table), 8 + 9 + 7);
}

#[test]
fn a_voice_with_no_cluster_left_counts_nothing_and_does_not_panic() {
    assert_eq!(right_of(&[vec![4], vec![3]]), 4);
    assert_eq!(right_of(&[vec![], vec![]]), 0);
    assert_eq!(right_of(&[]), 0);
}

#[test]
fn a_run_that_splits_into_nine_clusters_is_scored_without_a_panic() {
    let turns: Vec<Turn> = (0..9)
        .map(|index| turn(index * 2_000, (index + 1) * 2_000, index as u8))
        .collect();
    let spans: Vec<Said> = (0..9)
        .map(|index| said(index * 2_000, (index + 1) * 2_000, (index % 2) as usize))
        .collect();
    let counted = tally(&spans, &turns, 2);
    assert_eq!(counted.table.len(), 2);
    assert!(counted.table.iter().all(|row| row.len() == 9));
    assert_eq!(counted.unheard, 0);
    assert_eq!(right_of(&counted.table), 2);
}

#[test]
fn a_span_no_turn_covers_is_unheard_and_stays_in_the_denominator() {
    let turns = vec![turn(0, 2_000, 0), turn(6_000, 8_000, 1)];
    let spans = vec![
        said(0, 2_000, 0),
        said(2_000, 4_000, 0),
        said(6_000, 8_000, 1),
        said(8_000, 10_000, 1),
    ];
    let counted = tally(&spans, &turns, 2);
    assert_eq!(counted.unheard, 2);
    assert_eq!(right_of(&counted.table), 2);
    let score = Score {
        span_ms: 2_000,
        spans: spans.len(),
        right: right_of(&counted.table),
        unheard: counted.unheard,
    };
    assert_eq!(score.share(), 0.5);
    assert_eq!(score.wrong(), 0);
    let wrong = Score {
        right: 1,
        unheard: 1,
        ..score
    };
    assert_eq!(wrong.wrong(), 2);
}

#[test]
fn a_call_with_no_turn_at_all_has_every_span_unheard() {
    let counted = tally(&[said(0, 2_000, 0), said(2_000, 4_000, 1)], &[], 2);
    assert_eq!(counted.unheard, 2);
    assert_eq!(right_of(&counted.table), 0);
}

#[test]
fn the_real_model_passes_only_on_a_recording_and_never_on_a_generated_fixture() {
    let buzz = measured("you_vs_call", true, 0.40);
    let heard = measured("call", false, 0.93);
    assert_eq!(
        verdict_of(false, &[buzz.clone(), heard.clone()]),
        Verdict::Pass
    );
    assert_eq!(
        verdict_of(false, std::slice::from_ref(&buzz)),
        Verdict::Unproven
    );
    assert_eq!(verdict_of(false, &[]), Verdict::Unproven);
    let low = measured("call", false, 0.89);
    assert_eq!(verdict_of(false, &[buzz, heard, low]), Verdict::Fail);
}

#[test]
fn a_stand_in_run_reports_its_floors_and_never_pass_or_fail() {
    let held = [
        measured("you_vs_call", true, 1.0),
        measured("speaker_a_b", true, 1.0),
    ];
    assert_eq!(verdict_of(true, &held), Verdict::StandInHolds);
    let broken = [
        measured("you_vs_call", true, 1.0),
        measured("speaker_a_b", true, 0.97),
    ];
    assert_eq!(verdict_of(true, &broken), Verdict::StandInBroken);
    for verdict in [Verdict::StandInHolds, Verdict::StandInBroken] {
        let word = word_of(verdict);
        assert!(word.starts_with("stand-in, not the real model"), "{word}");
        assert!(!word.contains("PASS") && !word.contains("FAIL"), "{word}");
    }
}

#[test]
fn the_stand_in_on_the_generated_fixtures_holds_its_floors() {
    let embedder = standin();
    let rows: Vec<Measured> = [you_vs_call(), speaker_a_b()]
        .iter()
        .map(|fixture| {
            let score = measure(&embedder, fixture, PASS_SPAN_MS).expect("scores");
            measured(&fixture.name, fixture.is_generated, score.share())
        })
        .collect();
    assert_eq!(verdict_of(true, &rows), Verdict::StandInHolds);
}

#[test]
fn each_outcome_has_its_exit_code() {
    assert_eq!(exit_code_of(&Ok(Verdict::Pass)), 0);
    assert_eq!(exit_code_of(&Ok(Verdict::StandInHolds)), 0);
    assert_eq!(exit_code_of(&Ok(Verdict::Fail)), 1);
    assert_eq!(exit_code_of(&Ok(Verdict::StandInBroken)), 1);
    assert_eq!(exit_code_of(&Ok(Verdict::Unproven)), 2);
    assert_eq!(exit_code_of(&Err("bad".to_string())), 2);
}

#[test]
fn the_note_on_a_line_says_pass_floor_or_info() {
    let call = measured("call", false, 0.95);
    assert_eq!(note_of(false, &call, 2_000), "pass");
    assert_eq!(
        note_of(false, &measured("call", false, 0.5), 2_000),
        "below the pass number"
    );
    assert_eq!(note_of(false, &call, 1_000), "info");
    assert_eq!(note_of(true, &call, 2_000), "info");
    let buzz = measured("speaker_a_b", true, 0.60);
    assert_eq!(note_of(false, &buzz, 2_000), "info");
    assert_eq!(note_of(true, &buzz, 2_000), "under its floor");
    assert_eq!(
        note_of(true, &measured("speaker_a_b", true, 0.7), 3_000),
        "info"
    );
    assert_eq!(
        note_of(true, &measured("you_vs_call", true, 1.0), 2_000),
        "floor held"
    );
}

#[test]
fn the_options_read_every_flag_and_refuse_a_missing_value_or_a_misplaced_pair() {
    let options = options_of(&strings(&[
        "--stand-in",
        "--wav",
        "a.wav",
        "--labels",
        "a.json",
        "--pieces",
        "folder",
        "--model",
        "m.onnx",
        "--write",
        "out",
    ]))
    .expect("parses");
    assert!(options.is_stand_in);
    assert_eq!(options.wavs.len(), 1);
    assert_eq!(options.pieces.len(), 1);
    assert_eq!(options.model.as_deref(), Some("m.onnx"));
    assert!(options.write_to.is_some());

    assert!(options_of(&strings(&["--model"])).is_err());
    assert!(options_of(&strings(&["--labels", "a.json", "--wav", "a.wav"])).is_err());
    assert!(options_of(&strings(&["--wav", "a.wav"])).is_err());
    assert!(options_of(&strings(&["--wav", "a.wav", "--pieces", "folder"])).is_err());
    assert!(options_of(&strings(&["--nope", "x"])).is_err());
    assert_eq!(options_of(&[]).expect("parses"), Default::default());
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
