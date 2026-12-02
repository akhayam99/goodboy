use super::cluster::{labelled, turns_of, ClusterError, Turn, Voice};

const SAMPLE_RATE: u64 = 16_000;
const MIN_VOICE_SAMPLES: usize = 16_000;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EmbedError(pub String);

pub trait Embedder {
    fn embed(&self, samples: &[f32]) -> Result<Vec<f32>, EmbedError>;
}

impl<E: Embedder + ?Sized> Embedder for std::rc::Rc<E> {
    fn embed(&self, samples: &[f32]) -> Result<Vec<f32>, EmbedError> {
        (**self).embed(samples)
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum SessionError {
    Cluster(ClusterError),
    Embed(EmbedError),
}

pub struct Session<E: Embedder> {
    embedder: E,
    voices: Vec<Voice>,
}

impl<E: Embedder> Session<E> {
    pub fn new(embedder: E) -> Self {
        Session {
            embedder,
            voices: Vec::new(),
        }
    }

    pub fn len(&self) -> usize {
        self.voices.len()
    }

    pub fn is_empty(&self) -> bool {
        self.voices.is_empty()
    }

    pub fn hear(&mut self, start_ms: u64, samples: &[f32]) -> Result<(), SessionError> {
        if samples.len() < MIN_VOICE_SAMPLES {
            return Ok(());
        }
        let embedding = self.embedder.embed(samples).map_err(SessionError::Embed)?;
        let length_ms = samples.len() as u64 * 1_000 / SAMPLE_RATE;
        self.voices.push(Voice {
            start_ms,
            end_ms: start_ms + length_ms,
            embedding,
        });
        Ok(())
    }

    pub fn spans(mut self) -> Vec<Turn> {
        let mut voices = std::mem::take(&mut self.voices);
        let spans = labelled(&voices);
        for voice in &mut voices {
            voice.embedding.iter_mut().for_each(|value| *value = 0.0);
        }
        spans
    }

    pub fn finish(mut self) -> Result<Vec<Turn>, SessionError> {
        let voices = std::mem::take(&mut self.voices);
        turns_of(&voices).map_err(SessionError::Cluster)
    }
}

impl<E: Embedder> Drop for Session<E> {
    fn drop(&mut self) {
        for voice in &mut self.voices {
            voice.embedding.iter_mut().for_each(|value| *value = 0.0);
        }
        self.voices.clear();
    }
}

#[cfg(test)]
mod tests {
    use super::{EmbedError, Embedder, Session, SessionError};
    use crate::diarize::cluster::ClusterError;

    struct ByLevel;

    impl Embedder for ByLevel {
        fn embed(&self, samples: &[f32]) -> Result<Vec<f32>, EmbedError> {
            let level = samples.first().copied().unwrap_or(0.0);
            Ok(vec![level, 1.0 - level, 0.0])
        }
    }

    struct Broken;

    impl Embedder for Broken {
        fn embed(&self, _samples: &[f32]) -> Result<Vec<f32>, EmbedError> {
            Err(EmbedError("model refused".to_string()))
        }
    }

    fn twenty_seconds(level: f32) -> Vec<f32> {
        vec![level; 16_000 * 20]
    }

    #[test]
    fn two_levels_in_turn_finish_as_two_speakers() {
        let mut session = Session::new(ByLevel);
        for (index, level) in [1.0, 0.0, 1.0, 0.0].into_iter().enumerate() {
            session
                .hear(index as u64 * 20_000, &twenty_seconds(level))
                .unwrap();
        }
        assert_eq!(session.len(), 4);
        let turns = session.finish().unwrap();
        assert_eq!(turns.len(), 4);
        assert_eq!(turns[0].speaker, 0);
        assert_eq!(turns[1].speaker, 1);
    }

    #[test]
    fn a_blip_of_audio_is_not_embedded() {
        let mut session = Session::new(Broken);
        session.hear(0, &[0.5; 800]).unwrap();
        assert!(session.is_empty());
    }

    #[test]
    fn an_embedder_failure_is_reported_and_keeps_nothing() {
        let mut session = Session::new(Broken);
        let result = session.hear(0, &twenty_seconds(0.5));
        assert_eq!(
            result,
            Err(SessionError::Embed(EmbedError("model refused".to_string())))
        );
        assert!(session.is_empty());
    }

    #[test]
    fn finishing_a_session_with_one_voice_says_too_short() {
        let mut session = Session::new(ByLevel);
        session.hear(0, &twenty_seconds(1.0)).unwrap();
        assert_eq!(
            session.finish(),
            Err(SessionError::Cluster(ClusterError::TooShort))
        );
    }
}
