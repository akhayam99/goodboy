use super::fbank::{centered, log_mel, samples_for_frames, MEL_BINS};
use super::session::{EmbedError, Embedder};

pub const CHUNK_FRAMES: usize = 200;
const MAX_CHUNKS: usize = 3;

pub trait Encoder {
    fn encode(&self, features: &[[f32; MEL_BINS]]) -> Result<Vec<f32>, EmbedError>;
}

pub struct FbankEmbedder<M: Encoder> {
    encoder: M,
}

impl<M: Encoder> FbankEmbedder<M> {
    pub fn new(encoder: M) -> Self {
        FbankEmbedder { encoder }
    }
}

fn chunk_samples() -> usize {
    samples_for_frames(CHUNK_FRAMES)
}

fn tiled(samples: &[f32], length: usize) -> Vec<f32> {
    samples.iter().copied().cycle().take(length).collect()
}

fn starts_of(length: usize) -> Vec<usize> {
    let chunk = chunk_samples();
    let spare = length.saturating_sub(chunk);
    let count = (1 + spare / chunk).min(MAX_CHUNKS);
    if count == 1 {
        return vec![spare / 2];
    }
    (0..count)
        .map(|index| spare * index / (count - 1))
        .collect()
}

fn unit(vector: Vec<f32>) -> Vec<f32> {
    let length = vector.iter().map(|value| value * value).sum::<f32>().sqrt();
    if length <= f32::EPSILON || !length.is_finite() {
        return vector;
    }
    vector.into_iter().map(|value| value / length).collect()
}

impl<M: Encoder> Embedder for FbankEmbedder<M> {
    fn embed(&self, samples: &[f32]) -> Result<Vec<f32>, EmbedError> {
        if samples.is_empty() {
            return Err(EmbedError("there is no audio to embed".to_string()));
        }
        let chunk = chunk_samples();
        let source = if samples.len() < chunk {
            tiled(samples, chunk)
        } else {
            samples.to_vec()
        };
        let mut total: Vec<f32> = Vec::new();
        for start in starts_of(source.len()) {
            let mut features = log_mel(&source[start..start + chunk]);
            centered(&mut features);
            let embedding = unit(self.encoder.encode(&features)?);
            if total.is_empty() {
                total = embedding;
                continue;
            }
            if total.len() != embedding.len() {
                return Err(EmbedError("the model changed its output size".to_string()));
            }
            total.iter_mut().zip(&embedding).for_each(|(a, b)| *a += b);
        }
        Ok(total)
    }
}

#[cfg(feature = "speaker")]
pub use onnx::{load_embedder, OnnxEncoder};

#[cfg(feature = "speaker")]
mod onnx {
    use std::rc::Rc;

    use tract_onnx::prelude::*;

    use super::{Encoder, FbankEmbedder, CHUNK_FRAMES};
    use crate::diarize::fbank::MEL_BINS;
    use crate::diarize::session::{EmbedError, Embedder};
    use crate::protocol::FailureReason;
    use crate::server::Failure;

    type Plan = std::sync::Arc<TypedRunnableModel>;

    pub struct OnnxEncoder {
        plan: Plan,
    }

    fn refused(error: impl std::fmt::Display) -> EmbedError {
        EmbedError(error.to_string())
    }

    impl OnnxEncoder {
        pub fn load(path: &str) -> Result<Self, EmbedError> {
            let model = tract_onnx::onnx().model_for_path(path).map_err(refused)?;
            Self::from_model(model)
        }

        fn from_model(model: InferenceModel) -> Result<Self, EmbedError> {
            let shape = tvec!(1, CHUNK_FRAMES, MEL_BINS);
            let plan = model
                .with_input_fact(0, InferenceFact::dt_shape(f32::datum_type(), shape))
                .map_err(refused)?
                .into_optimized()
                .map_err(refused)?
                .into_runnable()
                .map_err(refused)?;
            let encoder = OnnxEncoder { plan };
            let probe = encoder.encode(&[[0.0; MEL_BINS]; CHUNK_FRAMES])?;
            if probe.is_empty() || probe.iter().any(|value| !value.is_finite()) {
                return Err(EmbedError("the model gave no usable embedding".to_string()));
            }
            Ok(encoder)
        }
    }

    pub fn load_embedder(path: &str) -> Result<Rc<dyn Embedder>, Failure> {
        let encoder = OnnxEncoder::load(path)
            .map_err(|error| Failure::new(FailureReason::BadModel, &error.0))?;
        Ok(Rc::new(FbankEmbedder::new(encoder)))
    }

    impl Encoder for OnnxEncoder {
        fn encode(&self, features: &[[f32; MEL_BINS]]) -> Result<Vec<f32>, EmbedError> {
            let flat: Vec<f32> = features.iter().flatten().copied().collect();
            let input =
                Tensor::from_shape(&[1, features.len(), MEL_BINS], &flat).map_err(refused)?;
            let outputs = self.plan.run(tvec!(input.into())).map_err(refused)?;
            let view = outputs[0].to_plain_array_view::<f32>().map_err(refused)?;
            Ok(view.iter().copied().collect())
        }
    }

    #[cfg(test)]
    mod tests {
        use tract_onnx::pb::{
            attribute_proto::AttributeType, type_proto, AttributeProto, GraphProto, ModelProto,
            NodeProto, OperatorSetIdProto, TypeProto, ValueInfoProto,
        };

        use super::*;

        fn mean_over_time() -> ModelProto {
            let node = NodeProto {
                input: vec!["feats".to_string()],
                output: vec!["embs".to_string()],
                name: "mean".to_string(),
                op_type: "ReduceMean".to_string(),
                attribute: vec![
                    AttributeProto {
                        name: "axes".to_string(),
                        r#type: AttributeType::Ints as i32,
                        ints: vec![1],
                        ..Default::default()
                    },
                    AttributeProto {
                        name: "keepdims".to_string(),
                        r#type: AttributeType::Int as i32,
                        i: 0,
                        ..Default::default()
                    },
                ],
                ..Default::default()
            };
            let value = |name: &str| ValueInfoProto {
                name: name.to_string(),
                r#type: Some(TypeProto {
                    value: Some(type_proto::Value::TensorType(type_proto::Tensor {
                        elem_type: 1,
                        shape: None,
                    })),
                    ..Default::default()
                }),
                ..Default::default()
            };
            ModelProto {
                ir_version: 8,
                opset_import: vec![OperatorSetIdProto {
                    domain: String::new(),
                    version: 13,
                }],
                graph: Some(GraphProto {
                    name: "mean_over_time".to_string(),
                    node: vec![node],
                    input: vec![value("feats")],
                    output: vec![value("embs")],
                    ..Default::default()
                }),
                ..Default::default()
            }
        }

        fn encoder() -> OnnxEncoder {
            let model = tract_onnx::onnx()
                .model_for_proto_model(&mean_over_time())
                .expect("the proto parses");
            OnnxEncoder::from_model(model).expect("the model loads")
        }

        #[test]
        fn a_tiny_onnx_graph_runs_through_the_same_path_as_the_real_model() {
            let mut rows = [[0.0; MEL_BINS]; CHUNK_FRAMES];
            rows.iter_mut().for_each(|row| row[3] = 2.0);
            let embedding = encoder().encode(&rows).expect("runs");
            assert_eq!(embedding.len(), MEL_BINS);
            assert!((embedding[3] - 2.0).abs() < 1e-6);
            assert!(embedding[4].abs() < 1e-6);
        }

        #[test]
        fn the_full_embedder_works_on_top_of_the_onnx_graph() {
            let embedder = FbankEmbedder::new(encoder());
            let audio: Vec<f32> = (0..16_000 * 3)
                .map(|index| 0.2 * (index as f32 * 0.05).sin())
                .collect();
            let embedding = embedder.embed(&audio).expect("embeds");
            assert_eq!(embedding.len(), MEL_BINS);
            assert!(embedding.iter().all(|value| value.is_finite()));
        }

        #[test]
        fn a_missing_file_is_a_refusal_and_not_a_panic() {
            assert!(OnnxEncoder::load("/nonexistent/model.onnx").is_err());
        }

        #[test]
        fn load_embedder_reports_a_bad_model() {
            let failure = load_embedder("/nonexistent/model.onnx")
                .err()
                .expect("fails");
            assert_eq!(failure.reason, FailureReason::BadModel);
        }
    }
}

#[cfg(test)]
mod tests {
    use std::cell::Cell;

    use super::*;

    struct MeanOfBins {
        calls: Cell<usize>,
    }

    impl Encoder for MeanOfBins {
        fn encode(&self, features: &[[f32; MEL_BINS]]) -> Result<Vec<f32>, EmbedError> {
            self.calls.set(self.calls.get() + 1);
            assert_eq!(features.len(), CHUNK_FRAMES);
            Ok(vec![1.0, features[0][0], features[0][1]])
        }
    }

    fn embedder() -> FbankEmbedder<MeanOfBins> {
        FbankEmbedder::new(MeanOfBins {
            calls: Cell::new(0),
        })
    }

    fn noise(length: usize) -> Vec<f32> {
        (0..length)
            .map(|index| ((index * 7919) % 200) as f32 / 1_000.0 - 0.1)
            .collect()
    }

    #[test]
    fn a_blip_is_tiled_up_to_one_chunk() {
        let embedder = embedder();
        let embedding = embedder.embed(&noise(16_000)).unwrap();
        assert_eq!(embedding.len(), 3);
        assert_eq!(embedder.encoder.calls.get(), 1);
    }

    #[test]
    fn a_long_utterance_is_read_in_at_most_three_chunks() {
        let embedder = embedder();
        embedder.embed(&noise(16_000 * 30)).unwrap();
        assert_eq!(embedder.encoder.calls.get(), MAX_CHUNKS);
    }

    #[test]
    fn chunk_starts_cover_the_start_and_the_end() {
        let length = chunk_samples() * 4;
        let starts = starts_of(length);
        assert_eq!(
            starts,
            vec![0, chunk_samples() * 3 / 2, chunk_samples() * 3]
        );
        assert_eq!(starts_of(chunk_samples()), vec![0]);
    }

    #[test]
    fn nothing_to_embed_is_refused() {
        assert!(embedder().embed(&[]).is_err());
    }

    #[test]
    fn an_encoder_failure_is_passed_up() {
        struct Broken;
        impl Encoder for Broken {
            fn encode(&self, _: &[[f32; MEL_BINS]]) -> Result<Vec<f32>, EmbedError> {
                Err(EmbedError("no".to_string()))
            }
        }
        let result = FbankEmbedder::new(Broken).embed(&noise(16_000));
        assert_eq!(result, Err(EmbedError("no".to_string())));
    }
}
