use candle_core::{DType, Device, Result, Tensor};
use candle_nn::{Embedding, LayerNorm, Linear, Module};

use super::attention::{attend, past_only, split_heads, Rope, HEAD_WIDTH};
use super::dense::Dense;
use super::voice::Voice;
use super::weights::Weights;

pub const SUPPORTED_LAYERS: [usize; 2] = [6, 24];
pub const WIDTH: usize = 1024;
pub const HEADS: usize = 16;
pub const LATENT: usize = 32;
const NORM_EPS: f64 = 1e-5;

struct Layer {
    norm1: LayerNorm,
    norm2: LayerNorm,
    in_proj: Dense,
    out_proj: Dense,
    linear1: Dense,
    linear2: Dense,
}

pub struct Lm {
    layers: Vec<Layer>,
    rope: Rope,
    embed: Embedding,
    input_linear: Linear,
    out_norm: LayerNorm,
    out_eos: Linear,
    start: Tensor,
}

pub struct Memory {
    keys: Vec<Tensor>,
    values: Vec<Tensor>,
    known: usize,
}

impl Memory {
    pub fn after(voice: &Voice, room: usize) -> Result<Self> {
        let known = voice.known();
        let shape = (1, HEADS, known + room, HEAD_WIDTH);
        let mut keys = Vec::with_capacity(voice.layers());
        let mut values = Vec::with_capacity(voice.layers());
        for layer in 0..voice.layers() {
            let key = Tensor::zeros(shape, DType::F32, &Device::Cpu)?;
            let value = Tensor::zeros(shape, DType::F32, &Device::Cpu)?;
            key.slice_set(voice.keys(layer), 2, 0)?;
            value.slice_set(voice.values(layer), 2, 0)?;
            keys.push(key);
            values.push(value);
        }
        Ok(Self {
            keys,
            values,
            known,
        })
    }
}

pub struct Thought {
    pub last: Tensor,
    pub end_score: f32,
}

impl Lm {
    pub fn load(weights: &Weights) -> Result<Self> {
        let count = weights.layer_count();
        if !SUPPORTED_LAYERS.contains(&count) {
            candle_core::bail!("the model has {count} layers, this helper reads 6 or 24");
        }
        let mut layers = Vec::with_capacity(count);
        for index in 0..count {
            let name = format!("flow_lm.transformer.layers.{index}");
            layers.push(Layer {
                norm1: weights.layer_norm(&format!("{name}.norm1"), NORM_EPS)?,
                norm2: weights.layer_norm(&format!("{name}.norm2"), NORM_EPS)?,
                in_proj: weights.dense(&format!("{name}.self_attn.in_proj"))?,
                out_proj: weights.dense(&format!("{name}.self_attn.out_proj"))?,
                linear1: weights.dense(&format!("{name}.linear1"))?,
                linear2: weights.dense(&format!("{name}.linear2"))?,
            });
        }
        let table = weights.tensor("flow_lm.conditioner.embed.weight")?;
        Ok(Self {
            layers,
            rope: Rope::new()?,
            embed: Embedding::new(table, WIDTH),
            input_linear: weights.linear("flow_lm.input_linear", false)?,
            out_norm: weights.layer_norm("flow_lm.out_norm", NORM_EPS)?,
            out_eos: weights.linear("flow_lm.out_eos", true)?,
            start: weights.tensor("flow_lm.bos_emb")?.reshape((1, 1, LATENT))?,
        })
    }

    pub fn layers(&self) -> usize {
        self.layers.len()
    }

    pub fn start(&self) -> Tensor {
        self.start.clone()
    }

    fn forward(&self, input: &Tensor, memory: &mut Memory) -> Result<Tensor> {
        let steps = input.dim(1)?;
        let known = memory.known + steps;
        if known > memory.keys[0].dim(2)? {
            candle_core::bail!("the line is longer than its memory");
        }
        let mask = match steps {
            1 => None,
            _ => Some(past_only(steps, known, None)?),
        };
        let mut hidden = input.clone();
        for (index, layer) in self.layers.iter().enumerate() {
            let projected = layer.in_proj.forward(&layer.norm1.forward(&hidden)?)?;
            let heads = split_heads(&projected, &self.rope, memory.known)?;
            memory.keys[index].slice_set(&heads.keys, 2, memory.known)?;
            memory.values[index].slice_set(&heads.values, 2, memory.known)?;
            let keys = memory.keys[index].narrow(2, 0, known)?;
            let values = memory.values[index].narrow(2, 0, known)?;
            let attended = attend(&heads, &keys, &values, mask.as_ref())?;
            hidden = (hidden + layer.out_proj.forward(&attended)?)?;
            let wide = layer
                .linear1
                .forward(&layer.norm2.forward(&hidden)?)?
                .gelu()?;
            hidden = (hidden + layer.linear2.forward(&wide)?)?;
        }
        memory.known = known;
        Ok(hidden)
    }

    pub fn read(&self, tokens: &[u32], memory: &mut Memory) -> Result<()> {
        let ids = Tensor::from_vec(tokens.to_vec(), (1, tokens.len()), &Device::Cpu)?;
        self.forward(&self.embed.forward(&ids)?, memory)?;
        Ok(())
    }

    pub fn think(&self, input: &Tensor, memory: &mut Memory) -> Result<Thought> {
        let hidden = self.forward(&self.input_linear.forward(input)?, memory)?;
        let last = self.out_norm.forward(&hidden)?.reshape((1, WIDTH))?;
        let end_score = self
            .out_eos
            .forward(&last)?
            .flatten_all()?
            .to_vec1::<f32>()?[0];
        Ok(Thought { last, end_score })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn weights_with_layers(count: usize) -> std::path::PathBuf {
        let fields: Vec<String> = (0..count)
            .map(|index| {
                format!(
                    r#""flow_lm.transformer.layers.{index}.norm1.weight":{{"dtype":"F32","shape":[1],"data_offsets":[0,4]}}"#
                )
            })
            .collect();
        let header = format!("{{{}}}", fields.join(","));
        let path = std::env::temp_dir().join(format!(
            "goodboy-speak-lm-{}-{count}.safetensors",
            std::process::id()
        ));
        let mut file = std::fs::File::create(&path).expect("a file");
        file.write_all(&(header.len() as u64).to_le_bytes())
            .and_then(|()| file.write_all(header.as_bytes()))
            .and_then(|()| file.write_all(&[0; 4]))
            .expect("written");
        path
    }

    #[test]
    fn a_layer_count_other_than_six_or_twenty_four_is_refused() {
        for count in [0, 5, 12, 25] {
            let path = weights_with_layers(count);
            let weights = Weights::open(&path).expect("opens");
            let message = Lm::load(&weights).err().expect("refused").to_string();
            assert!(message.contains("6 or 24"), "{message}");
            std::fs::remove_file(path).expect("removed");
        }
    }
}
