# Who said what

> **Read this when** you change how voices on a call are told apart, the labels
> **Speaker A**, **Room** and **You**, or the voice model. **Not for** how lines
> are cut and decoded, see [speech-engine.md](speech-engine.md).

Nothing about a voice is stored: voices are compared in memory for one run and
zeroed after.

## After the stop

- **The hook.** `TranscriptionEngine::call_ended` is called by `Recorder::stop`.
  `speakers.rs` wraps the engine, runs `match_speakers` on a thread after the
  stop and emits `transcribe-speakers` when lines were labelled;
  `useMeetingPageRefresh` reads the open meeting again on it. The meeting key is
  passed as the capture id. `match_speakers` also refuses turns that start more
  than 5 seconds before the first call line.
- **The voices.** `helpers/transcribe/src/diarize/session.rs` keeps one `Voice`
  per span of call audio for one run and zeroes it on drop. `cluster.rs` first
  joins voices at a cosine similarity of 0.6, with 8 clusters at most. It then
  merges the two closest clusters one by one. Each merge re-assigns the voices
  to the nearest centre, in 4 rounds. It keeps the cluster count with the best
  silhouette. Two clusters that end at 0.6 or more are one voice. It needs 4
  voices and 60 seconds of call, and folds a turn under 1.5 seconds into its
  neighbour. The `Embedder` trait is the seam for the embedding model.
- **The alignment.** `src-tauri/src/transcribe/diarize.rs` cuts a call line at
  every speaker turn edge and fills gaps from the last known speaker. It folds
  runs under 1.5 seconds. It then labels the line by majority, or splits it when
  the line has 4 words or more.
- **The writer.** `speaker_store.rs` is the only writer of `speaker_key` on
  segments, a letter on `call` segments and `room` on `mic` segments. It checks
  the capture is `stopped` inside the transaction, so a run that ends after the
  meeting was deleted writes nothing. A split rewrites the capture with unique
  ids and a gapless `seq`.
- **A resume.** A clock that restarts inside one call makes the helper answer no
  call turns, so a shifted timeline never labels a line. A `room` list the
  helper already computed is kept.
- **The names.** `nameMeetingSpeaker` in the meetings slice writes
  `meeting_speakers` after checking the meeting still exists. The picker is
  `components/transcript/SpeakerName.tsx` and `SpeakerPicker.tsx`; the invite
  list comes from `speakerInviteesOf` and is empty when the event is not loaded.

## The voice model

- **The file.** `src-tauri/src/transcribe/speaker-model-manifest.json` pins
  WeSpeaker `voxceleb_resnet34.onnx` (26,534,127 bytes, SHA-256 from the Hugging
  Face file listing). A second `ModelManager` downloads it into
  `models/transcribe-speaker`, begins at launch next to the speech model, and
  only logs a failure. No window shows it. The file is mirrored on the
  `models-speaker-v1` release with its licence, and `isPublished` is `true`.
  Until the voice model is ready, every call line stays `Call`.
- **The embedder.** `diarize/fbank.rs` computes 80 bin Kaldi style log mel
  features (25 ms Hamming frames every 10 ms, pre-emphasis 0.97, 20 Hz floor,
  then mean removal). `diarize/embed.rs` runs 200 frame chunks, up to 3 per
  utterance, through `tract-onnx` (pure Rust, behind the `speaker` feature that
  `whisper` turns on). The unit tests run a real ONNX graph; the real model is
  not in CI.
- **The listener.** `diarize/listener.rs` embeds each call (system) utterance
  and each microphone utterance that the echo gate kept, in memory, as
  `server.rs` decodes it. Requests `load_speaker` and `turns` are in
  `protocol.rs` and `wire.rs`. `turns` clusters, answers and forgets. It answers
  the call `turns` and a `room` list. The microphone is heard only when
  `load_speaker` carries `can_hear_room`. The app sets it from `ROOM_MEASURED`
  in `transcribe/engine.rs`, which is false until a real voice run passes. With
  the gate closed no microphone window is cloned or embedded. A call that fails
  or restarts its clock keeps a `room` list that was computed.

## Room, a second voice at your microphone

`ROOM_MEASURED` is false until a run on real voices passes, so every microphone
line stays **You**.

- **The owner.** `diarize/owner.rs` takes the cluster with the most microphone
  speech as your voice. It must hold 20 seconds and at least 1.5 times the next
  cluster. A tie or a near tie gives no owner and no `room`. A span of 2 seconds
  or more in another cluster with 6 seconds in all goes to `room`, and touching
  spans join.
- **The write.** `speaker_store.rs` `apply` writes the call letters and the
  `mic` segments in one transaction. A segment is `room` when more than half of
  it lies in a `room` span. A failure leaves the old labels, and
  `transcribe-speakers` is not emitted. `match_speakers` also applies `room`
  when the capture has no call line.

`helpers/transcribe/tests/synthetic_voices.rs` clusters generated voices with a
stand-in embedder. It proves the plumbing and the clustering rules, not accuracy
on real speech.
