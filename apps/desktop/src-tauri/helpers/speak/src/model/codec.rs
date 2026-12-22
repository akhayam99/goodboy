use candle_core::{DType, Device, Result, Tensor};
use candle_nn::{Conv1d, ConvTranspose1d, LayerNorm, Linear, Module};

use super::attention::{attend, past_only, split_heads, Rope};
use super::weights::Weights;

const WIDTH: usize = 512;
const LAYERS: usize = 2;
const WINDOW: usize = 250;
const UPSAMPLE: usize = 16;
const RATIOS: [usize; 3] = [6, 5, 4];
const NORM_EPS: f64 = 1e-5;

struct Slot(usize);

struct Slots {
    count: usize,
}

impl Slots {
    fn next(&mut self) -> Slot {
        self.count += 1;
        Slot(self.count - 1)
    }
}

struct Stream {
    conv: Conv1d,
    kept: usize,
    slot: Slot,
}

impl Stream {
    fn load(weights: &Weights, name: &str, slots: &mut Slots) -> Result<Self> {
        let conv = weights.conv(&format!("{name}.conv"))?;
        let kept = conv.weight().dim(2)? - 1;
        Ok(Self {
            conv,
            kept,
            slot: slots.next(),
        })
    }

    fn forward(&self, input: &Tensor, held: &mut [Option<Tensor>]) -> Result<Tensor> {
        if self.kept == 0 {
            return self.conv.forward(input);
        }
        let (batch, channels, _) = input.dims3()?;
        let before = match held[self.slot.0].take() {
            Some(before) => before,
            None => Tensor::zeros((batch, channels, self.kept), DType::F32, &Device::Cpu)?,
        };
        let joined = Tensor::cat(&[&before, input], 2)?;
        let length = joined.dim(2)?;
        held[self.slot.0] = Some(
            joined
                .narrow(2, length - self.kept, self.kept)?
                .contiguous()?,
        );
        self.conv.forward(&joined)
    }
}

struct Grow {
    conv: ConvTranspose1d,
    overlap: usize,
    bias: Option<Tensor>,
    slot: Slot,
}

impl Grow {
    fn load(
        weights: &Weights,
        name: &str,
        stride: usize,
        groups: usize,
        has_bias: bool,
        slots: &mut Slots,
    ) -> Result<Self> {
        let conv = weights.conv_transpose(&format!("{name}.convtr"), stride, groups, has_bias)?;
        let overlap = conv.weight().dim(2)? - stride;
        let bias = match conv.bias() {
            Some(bias) => Some(bias.reshape((bias.elem_count(), 1))?),
            None => None,
        };
        Ok(Self {
            conv,
            overlap,
            bias,
            slot: slots.next(),
        })
    }

    fn forward(&self, input: &Tensor, held: &mut [Option<Tensor>]) -> Result<Tensor> {
        let grown = self.conv.forward(input)?;
        let length = grown.dim(2)?;
        let grown = match held[self.slot.0].take() {
            Some(carried) => Tensor::cat(
                &[
                    (grown.narrow(2, 0, self.overlap)? + carried)?,
                    grown.narrow(2, self.overlap, length - self.overlap)?,
                ],
                2,
            )?,
            None => grown,
        };
        let tail = grown.narrow(2, length - self.overlap, self.overlap)?;
        let tail = match &self.bias {
            Some(bias) => tail.broadcast_sub(bias)?,
            None => tail,
        };
        held[self.slot.0] = Some(tail.contiguous()?);
        grown.narrow(2, 0, length - self.overlap)
    }
}

enum Stage {
    Soften,
    Conv(Stream),
    Grow(Grow),
    Residual(Stream, Stream),
}

impl Stage {
    fn forward(&self, input: &Tensor, held: &mut [Option<Tensor>]) -> Result<Tensor> {
        match self {
            Stage::Soften => input.elu(1.0),
            Stage::Conv(stream) => stream.forward(input, held),
            Stage::Grow(grow) => grow.forward(input, held),
            Stage::Residual(narrow, wide) => {
                let inner = narrow.forward(&input.elu(1.0)?, held)?;
                input + wide.forward(&inner.elu(1.0)?, held)?
            }
        }
    }
}

struct Layer {
    norm1: LayerNorm,
    norm2: LayerNorm,
    in_proj: Linear,
    out_proj: Linear,
    linear1: Linear,
    linear2: Linear,
    scale1: Tensor,
    scale2: Tensor,
}

pub struct Codec {
    project: Linear,
    upsample: Grow,
    layers: Vec<Layer>,
    rope: Rope,
    stages: Vec<Stage>,
    slots: usize,
}

pub struct Decoding {
    held: Vec<Option<Tensor>>,
    past: Vec<Option<(Tensor, Tensor)>>,
    seen: usize,
}

impl Codec {
    pub fn load(weights: &Weights) -> Result<Self> {
        let mut slots = Slots { count: 0 };
        let project = weights.tensor("mimi.quantizer.output_proj.weight")?;
        let (outputs, inputs, _) = project.dims3()?;
        let upsample = Grow::load(
            weights,
            "mimi.upsample.convtr",
            UPSAMPLE,
            WIDTH,
            false,
            &mut slots,
        )?;
        let mut layers = Vec::with_capacity(LAYERS);
        for index in 0..LAYERS {
            let name = format!("mimi.decoder_transformer.transformer.layers.{index}");
            layers.push(Layer {
                norm1: weights.layer_norm(&format!("{name}.norm1"), NORM_EPS)?,
                norm2: weights.layer_norm(&format!("{name}.norm2"), NORM_EPS)?,
                in_proj: weights.linear(&format!("{name}.self_attn.in_proj"), false)?,
                out_proj: weights.linear(&format!("{name}.self_attn.out_proj"), false)?,
                linear1: weights.linear(&format!("{name}.linear1"), false)?,
                linear2: weights.linear(&format!("{name}.linear2"), false)?,
                scale1: weights.tensor(&format!("{name}.layer_scale_1.scale"))?,
                scale2: weights.tensor(&format!("{name}.layer_scale_2.scale"))?,
            });
        }
        let mut stages = vec![Stage::Conv(Stream::load(
            weights,
            "mimi.decoder.model.0",
            &mut slots,
        )?)];
        let mut index = 1;
        for ratio in RATIOS {
            stages.push(Stage::Soften);
            let name = format!("mimi.decoder.model.{}", index + 1);
            stages.push(Stage::Grow(Grow::load(
                weights, &name, ratio, 1, true, &mut slots,
            )?));
            let name = format!("mimi.decoder.model.{}", index + 2);
            stages.push(Stage::Residual(
                Stream::load(weights, &format!("{name}.block.1"), &mut slots)?,
                Stream::load(weights, &format!("{name}.block.3"), &mut slots)?,
            ));
            index += 3;
        }
        stages.push(Stage::Soften);
        let name = format!("mimi.decoder.model.{}", index + 1);
        stages.push(Stage::Conv(Stream::load(weights, &name, &mut slots)?));
        Ok(Self {
            project: Linear::new(project.reshape((outputs, inputs))?, None),
            upsample,
            layers,
            rope: Rope::new()?,
            stages,
            slots: slots.count,
        })
    }

    pub fn begin(&self) -> Decoding {
        Decoding {
            held: (0..self.slots).map(|_| None).collect(),
            past: (0..LAYERS).map(|_| None).collect(),
            seen: 0,
        }
    }

    fn attend(&self, input: &Tensor, decoding: &mut Decoding) -> Result<Tensor> {
        let steps = input.dim(1)?;
        let mut hidden = input.clone();
        for (index, layer) in self.layers.iter().enumerate() {
            let projected = layer.in_proj.forward(&layer.norm1.forward(&hidden)?)?;
            let heads = split_heads(&projected, &self.rope, decoding.seen)?;
            let (keys, values) = match decoding.past[index].take() {
                Some((keys, values)) => (
                    Tensor::cat(&[&keys, &heads.keys], 2)?,
                    Tensor::cat(&[&values, &heads.values], 2)?,
                ),
                None => (heads.keys.clone(), heads.values.clone()),
            };
            let known = keys.dim(2)?;
            let mask = past_only(steps, known, Some(WINDOW))?;
            let attended = attend(&heads, &keys, &values, Some(&mask))?;
            let kept = known.min(WINDOW);
            decoding.past[index] = Some((
                keys.narrow(2, known - kept, kept)?.contiguous()?,
                values.narrow(2, known - kept, kept)?.contiguous()?,
            ));
            let update = layer
                .out_proj
                .forward(&attended)?
                .broadcast_mul(&layer.scale1)?;
            hidden = (hidden + update)?;
            let wide = layer
                .linear1
                .forward(&layer.norm2.forward(&hidden)?)?
                .gelu()?;
            let update = layer.linear2.forward(&wide)?.broadcast_mul(&layer.scale2)?;
            hidden = (hidden + update)?;
        }
        decoding.seen += steps;
        Ok(hidden)
    }

    pub fn sound(&self, latent: &Tensor, decoding: &mut Decoding) -> Result<Vec<f32>> {
        let wide = self
            .project
            .forward(latent)?
            .transpose(1, 2)?
            .contiguous()?;
        let frames = self.upsample.forward(&wide, &mut decoding.held)?;
        let attended = self.attend(&frames.transpose(1, 2)?.contiguous()?, decoding)?;
        let mut audio = attended.transpose(1, 2)?.contiguous()?;
        for stage in &self.stages {
            audio = stage.forward(&audio, &mut decoding.held)?;
        }
        audio.flatten_all()?.to_vec1::<f32>()
    }
}
