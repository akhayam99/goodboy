pub const MAX_SPEAKERS: usize = 8;
pub const JOIN_SIMILARITY: f32 = 0.6;
pub const MIN_VOICES: usize = 4;
pub const MIN_CALL_MS: u64 = 60_000;
pub const MIN_TURN_MS: u64 = 1_500;
const REFINE_ROUNDS: usize = 4;

#[derive(Debug, Clone, PartialEq)]
pub struct Voice {
    pub start_ms: u64,
    pub end_ms: u64,
    pub embedding: Vec<f32>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Turn {
    pub start_ms: u64,
    pub end_ms: u64,
    pub speaker: u8,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ClusterError {
    TooShort,
    OneVoice,
}

fn norm(vector: &[f32]) -> f32 {
    vector.iter().map(|value| value * value).sum::<f32>().sqrt()
}

fn unit(vector: &[f32]) -> Option<Vec<f32>> {
    let length = norm(vector);
    if length <= f32::EPSILON || !length.is_finite() {
        return None;
    }
    Some(vector.iter().map(|value| value / length).collect())
}

fn dot(left: &[f32], right: &[f32]) -> f32 {
    left.iter().zip(right).map(|(a, b)| a * b).sum()
}

#[derive(Clone)]
struct Centroid {
    sum: Vec<f32>,
    count: usize,
}

impl Centroid {
    fn new(first: &[f32]) -> Self {
        Centroid {
            sum: first.to_vec(),
            count: 1,
        }
    }

    fn add(&mut self, vector: &[f32]) {
        for (slot, value) in self.sum.iter_mut().zip(vector) {
            *slot += value;
        }
        self.count += 1;
    }

    fn similarity(&self, vector: &[f32]) -> f32 {
        match unit(&self.sum) {
            Some(center) => dot(&center, vector),
            None => -1.0,
        }
    }

    fn absorb(&mut self, other: Centroid) {
        for (slot, value) in self.sum.iter_mut().zip(&other.sum) {
            *slot += value;
        }
        self.count += other.count;
    }

    fn likeness(&self, other: &Centroid) -> f32 {
        match unit(&other.sum) {
            Some(center) => self.similarity(&center),
            None => -1.0,
        }
    }
}

fn closest_pair(centroids: &[Centroid]) -> Option<(usize, usize)> {
    let mut best: Option<(usize, usize, f32)> = None;
    for left in 0..centroids.len() {
        for right in left + 1..centroids.len() {
            let likeness = centroids[left].likeness(&centroids[right]);
            if best.is_none_or(|(_, _, top)| likeness > top) {
                best = Some((left, right, likeness));
            }
        }
    }
    best.map(|(left, right, _)| (left, right))
}

fn silhouette_of(vectors: &[Vec<f32>], centroids: &[Centroid]) -> f32 {
    let centers: Vec<Option<Vec<f32>>> = centroids.iter().map(|c| unit(&c.sum)).collect();
    let mut total = 0.0;
    for vector in vectors {
        let mut sims: Vec<f32> = centers
            .iter()
            .map(|center| center.as_ref().map_or(-1.0, |center| dot(center, vector)))
            .collect();
        sims.sort_by(|left, right| right.total_cmp(left));
        let own = 1.0 - sims[0];
        let next = 1.0 - sims[1];
        let widest = own.max(next);
        if widest > f32::EPSILON {
            total += (next - own) / widest;
        }
    }
    total / vectors.len().max(1) as f32
}

fn chosen(vectors: &[Vec<f32>], first: Vec<Centroid>) -> Vec<Centroid> {
    let mut current = refined(vectors, first);
    let mut best: Option<(f32, Vec<Centroid>)> = None;
    while current.len() >= 2 {
        let score = silhouette_of(vectors, &current);
        if best.as_ref().is_none_or(|(top, _)| score >= *top) {
            best = Some((score, current.clone()));
        }
        let Some((left, right)) = closest_pair(&current) else {
            break;
        };
        let mut next = current;
        let other = next.remove(right);
        next[left].absorb(other);
        current = refined(vectors, next);
    }
    without_twins(best.map_or(current, |(_, centroids)| centroids))
}

fn without_twins(first: Vec<Centroid>) -> Vec<Centroid> {
    let mut centroids = first;
    while let Some((left, right)) = closest_pair(&centroids) {
        if centroids[left].likeness(&centroids[right]) < JOIN_SIMILARITY {
            break;
        }
        let other = centroids.remove(right);
        centroids[left].absorb(other);
    }
    centroids
}

fn nearest(centroids: &[Centroid], vector: &[f32]) -> Option<(usize, f32)> {
    centroids
        .iter()
        .enumerate()
        .map(|(index, centroid)| (index, centroid.similarity(vector)))
        .max_by(|left, right| left.1.total_cmp(&right.1))
}

fn first_pass(vectors: &[Vec<f32>]) -> Vec<Centroid> {
    let mut centroids: Vec<Centroid> = Vec::new();
    for vector in vectors {
        let best = nearest(&centroids, vector);
        match best {
            Some((index, similarity))
                if similarity >= JOIN_SIMILARITY || centroids.len() >= MAX_SPEAKERS =>
            {
                centroids[index].add(vector);
            }
            _ => centroids.push(Centroid::new(vector)),
        }
    }
    centroids
}

fn second_pass(vectors: &[Vec<f32>], centroids: &[Centroid]) -> Vec<usize> {
    vectors
        .iter()
        .map(|vector| nearest(centroids, vector).map_or(0, |(index, _)| index))
        .collect()
}

fn rebuilt(vectors: &[Vec<f32>], labels: &[usize], clusters: usize) -> Vec<Centroid> {
    let mut centroids: Vec<Option<Centroid>> = (0..clusters).map(|_| None).collect();
    for (vector, label) in vectors.iter().zip(labels) {
        match &mut centroids[*label] {
            Some(centroid) => centroid.add(vector),
            slot => *slot = Some(Centroid::new(vector)),
        }
    }
    centroids.into_iter().flatten().collect()
}

fn refined(vectors: &[Vec<f32>], first: Vec<Centroid>) -> Vec<Centroid> {
    let mut centroids = first;
    let mut last: Vec<usize> = Vec::new();
    for _ in 0..REFINE_ROUNDS {
        let labels = second_pass(vectors, &centroids);
        if labels == last {
            break;
        }
        centroids = rebuilt(vectors, &labels, centroids.len());
        last = labels;
    }
    centroids
}

fn in_order_of_appearance(labels: &[usize]) -> Vec<u8> {
    let mut seen: Vec<usize> = Vec::new();
    labels
        .iter()
        .map(|label| {
            let position = seen.iter().position(|known| known == label);
            let index = position.unwrap_or_else(|| {
                seen.push(*label);
                seen.len() - 1
            });
            index as u8
        })
        .collect()
}

fn merged(spans: Vec<Turn>) -> Vec<Turn> {
    let mut turns: Vec<Turn> = Vec::new();
    for span in spans {
        match turns.last_mut() {
            Some(last) if last.speaker == span.speaker => {
                last.end_ms = last.end_ms.max(span.end_ms)
            }
            _ => turns.push(span),
        }
    }
    turns
}

fn length_of(turn: &Turn) -> u64 {
    turn.end_ms - turn.start_ms
}

fn neighbour_of(turns: &[Turn], index: usize) -> usize {
    if index == 0 {
        return 1;
    }
    if index == turns.len() - 1 {
        return index - 1;
    }
    if length_of(&turns[index - 1]) >= length_of(&turns[index + 1]) {
        return index - 1;
    }
    index + 1
}

fn absorb_short(turns: Vec<Turn>) -> Vec<Turn> {
    let mut current = turns;
    loop {
        let short = current
            .iter()
            .position(|turn| length_of(turn) < MIN_TURN_MS);
        let Some(index) = short else {
            return current;
        };
        if current.len() == 1 {
            return current;
        }
        let into = neighbour_of(&current, index);
        let speaker = current[into].speaker;
        current[index].speaker = speaker;
        current = merged(current);
    }
}

fn usable_of(voices: &[Voice]) -> Vec<(&Voice, Vec<f32>)> {
    let mut usable: Vec<(&Voice, Vec<f32>)> = voices
        .iter()
        .filter(|voice| voice.end_ms > voice.start_ms)
        .filter_map(|voice| unit(&voice.embedding).map(|vector| (voice, vector)))
        .collect();
    usable.sort_by_key(|(voice, _)| (voice.start_ms, voice.end_ms));
    usable
}

fn span_of(usable: &[(&Voice, Vec<f32>)]) -> u64 {
    match (usable.first(), usable.last()) {
        (Some((first, _)), Some((last, _))) => last.end_ms.saturating_sub(first.start_ms),
        _ => 0,
    }
}

fn spans_by_voice(usable: &[(&Voice, Vec<f32>)]) -> Vec<Turn> {
    let vectors: Vec<Vec<f32>> = usable.iter().map(|(_, vector)| vector.clone()).collect();
    let centroids = chosen(&vectors, first_pass(&vectors));
    let labels = in_order_of_appearance(&second_pass(&vectors, &centroids));
    usable
        .iter()
        .zip(&labels)
        .map(|((voice, _), speaker)| Turn {
            start_ms: voice.start_ms,
            end_ms: voice.end_ms,
            speaker: *speaker,
        })
        .collect()
}

pub fn labelled(voices: &[Voice]) -> Vec<Turn> {
    spans_by_voice(&usable_of(voices))
}

pub fn turns_of(voices: &[Voice]) -> Result<Vec<Turn>, ClusterError> {
    let usable = usable_of(voices);
    if usable.len() < MIN_VOICES || span_of(&usable) < MIN_CALL_MS {
        return Err(ClusterError::TooShort);
    }
    let mut turns = absorb_short(merged(spans_by_voice(&usable)));
    let held: Vec<usize> = turns.iter().map(|turn| turn.speaker as usize).collect();
    let speakers = in_order_of_appearance(&held);
    if speakers.iter().all(|speaker| *speaker == 0) {
        return Err(ClusterError::OneVoice);
    }
    for (turn, speaker) in turns.iter_mut().zip(speakers) {
        turn.speaker = speaker;
    }
    Ok(turns)
}

#[cfg(test)]
mod tests {
    use super::{turns_of, ClusterError, Turn, Voice};

    fn voice(start_s: u64, end_s: u64, embedding: [f32; 3]) -> Voice {
        Voice {
            start_ms: start_s * 1_000,
            end_ms: end_s * 1_000,
            embedding: embedding.to_vec(),
        }
    }

    const ADA: [f32; 3] = [1.0, 0.1, 0.0];
    const TEO: [f32; 3] = [0.0, 0.1, 1.0];

    #[test]
    fn two_voices_that_alternate_become_two_speakers_in_order_of_appearance() {
        let voices = vec![
            voice(0, 20, ADA),
            voice(20, 40, TEO),
            voice(40, 60, ADA),
            voice(60, 80, TEO),
        ];
        let turns = turns_of(&voices).unwrap();
        let speakers: Vec<u8> = turns.iter().map(|turn| turn.speaker).collect();
        assert_eq!(speakers, [0, 1, 0, 1]);
        assert_eq!(
            turns[0],
            Turn {
                start_ms: 0,
                end_ms: 20_000,
                speaker: 0
            }
        );
    }

    #[test]
    fn neighbours_of_one_voice_merge_into_one_turn() {
        let voices = vec![
            voice(0, 15, ADA),
            voice(15, 30, ADA),
            voice(30, 50, TEO),
            voice(50, 70, TEO),
        ];
        let turns = turns_of(&voices).unwrap();
        assert_eq!(turns.len(), 2);
        assert_eq!(turns[0].end_ms, 30_000);
        assert_eq!(turns[1].start_ms, 30_000);
    }

    #[test]
    fn a_short_call_gives_no_speakers() {
        let voices = vec![voice(0, 5, ADA), voice(5, 10, TEO)];
        assert_eq!(turns_of(&voices), Err(ClusterError::TooShort));
    }

    #[test]
    fn one_voice_all_call_long_gives_no_speakers() {
        let voices = vec![
            voice(0, 20, ADA),
            voice(20, 40, ADA),
            voice(40, 60, ADA),
            voice(60, 80, ADA),
        ];
        assert_eq!(turns_of(&voices), Err(ClusterError::OneVoice));
    }

    #[test]
    fn a_voice_with_no_signal_is_skipped() {
        let voices = vec![
            voice(0, 20, ADA),
            voice(20, 30, [0.0, 0.0, 0.0]),
            voice(30, 50, TEO),
            voice(50, 70, ADA),
            voice(70, 90, TEO),
        ];
        let turns = turns_of(&voices).unwrap();
        assert_eq!(turns.len(), 4);
    }

    fn first_word(embedding: [f32; 3]) -> Voice {
        Voice {
            start_ms: 0,
            end_ms: 1_200,
            embedding: embedding.to_vec(),
        }
    }

    #[test]
    fn a_first_word_joined_to_the_only_other_voice_gives_no_speakers() {
        let voices = vec![
            first_word(ADA),
            voice(2, 30, TEO),
            voice(30, 60, TEO),
            voice(60, 90, TEO),
        ];
        assert_eq!(turns_of(&voices), Err(ClusterError::OneVoice));
    }

    #[test]
    fn speakers_are_counted_from_zero_after_a_first_word_is_joined() {
        const MIA: [f32; 3] = [0.0, 1.0, 0.0];
        let voices = vec![
            first_word(ADA),
            voice(2, 30, TEO),
            voice(30, 60, MIA),
            voice(60, 90, TEO),
        ];
        let turns = turns_of(&voices).unwrap();
        let speakers: Vec<u8> = turns.iter().map(|turn| turn.speaker).collect();
        assert_eq!(speakers, [0, 1, 0]);
    }

    #[test]
    fn a_blip_shorter_than_a_turn_joins_its_neighbour() {
        let voices = vec![
            voice(0, 30, ADA),
            Voice {
                start_ms: 30_000,
                end_ms: 30_800,
                embedding: TEO.to_vec(),
            },
            voice(31, 60, ADA),
            voice(60, 90, TEO),
        ];
        let turns = turns_of(&voices).unwrap();
        let speakers: Vec<u8> = turns.iter().map(|turn| turn.speaker).collect();
        assert_eq!(speakers, [0, 1]);
        assert_eq!(turns[0].end_ms, 60_000);
    }

    #[test]
    fn a_voice_that_wanders_along_an_arc_is_one_speaker_and_not_the_two_ends_of_it() {
        let arc = [0.0_f32, 60.0, 30.0, 15.0, 45.0, 5.0, 55.0, 20.0, 40.0];
        let mut voices = Vec::new();
        for (index, degrees) in arc.iter().enumerate() {
            let radians = degrees.to_radians();
            let start_ms = index as u64 * 20_000;
            voices.push(Voice {
                start_ms,
                end_ms: start_ms + 10_000,
                embedding: vec![radians.cos(), radians.sin(), 0.0, 0.0],
            });
            voices.push(Voice {
                start_ms: start_ms + 10_000,
                end_ms: start_ms + 20_000,
                embedding: vec![0.0, 0.0, 1.0, 0.1],
            });
        }
        let turns = turns_of(&voices).unwrap();
        let top = turns.iter().map(|turn| turn.speaker).max().unwrap();
        assert_eq!(top, 1);
        assert_eq!(turns.len(), 18);
    }

    #[test]
    fn labelled_gives_every_voice_its_cluster_even_in_a_short_run() {
        let voices = vec![voice(0, 5, ADA), voice(5, 10, TEO), voice(10, 15, ADA)];
        let spans = super::labelled(&voices);
        let speakers: Vec<u8> = spans.iter().map(|span| span.speaker).collect();
        assert_eq!(speakers, [0, 1, 0]);
        assert!(super::labelled(&[]).is_empty());
    }

    #[test]
    fn more_voices_than_the_cap_fold_into_the_nearest() {
        let mut voices = Vec::new();
        for index in 0..12_u64 {
            let mut embedding = [0.0_f32; 12];
            embedding[index as usize] = 1.0;
            voices.push(Voice {
                start_ms: index * 10_000,
                end_ms: index * 10_000 + 10_000,
                embedding: embedding.to_vec(),
            });
        }
        let turns = turns_of(&voices).unwrap();
        let top = turns.iter().map(|turn| turn.speaker).max().unwrap();
        assert!(usize::from(top) < super::MAX_SPEAKERS);
    }
}
