use candle_core::{DType, Device, Result, Tensor, D};
use candle_nn::{LayerNorm, Linear, Module};

use super::weights::Weights;

const BLOCKS: usize = 6;
const WIDTH: usize = 512;
const TIME_WIDTH: usize = 256;
const MAX_PERIOD: f64 = 10_000.0;
const NORM_EPS: f64 = 1e-6;
const TIME_NORM_EPS: f64 = 1e-5;
const NAME: &str = "flow_lm.flow_net";

struct Block {
    norm: LayerNorm,
    first: Linear,
    second: Linear,
    modulation: Linear,
}

pub struct Flow {
    condition: Linear,
    input: Linear,
    blocks: Vec<Block>,
    last_norm: LayerNorm,
    last_linear: Linear,
    last_modulation: Linear,
    time: Tensor,
}

fn modulate(input: &Tensor, shift: &Tensor, scale: &Tensor) -> Result<Tensor> {
    input.broadcast_mul(&(scale + 1.0)?)?.broadcast_add(shift)
}

fn time_embedding(weights: &Weights, index: usize, time: f32) -> Result<Tensor> {
    let name = format!("{NAME}.time_embed.{index}.mlp");
    let half = TIME_WIDTH / 2;
    let rates = Tensor::arange(0_u32, half as u32, &Device::Cpu)?
        .to_dtype(DType::F32)?
        .affine(-MAX_PERIOD.ln() / half as f64, 0.0)?
        .exp()?;
    let angles = (rates * f64::from(time))?.reshape((1, half))?;
    let waves = Tensor::cat(&[angles.cos()?, angles.sin()?], D::Minus1)?;
    let hidden = weights
        .linear(&format!("{name}.0"), true)?
        .forward(&waves)?
        .silu()?;
    let hidden = weights
        .linear(&format!("{name}.2"), true)?
        .forward(&hidden)?;
    let spread = (hidden.var_keepdim(D::Minus1)? + TIME_NORM_EPS)?.sqrt()?;
    hidden
        .broadcast_div(&spread)?
        .broadcast_mul(&weights.tensor(&format!("{name}.3.alpha"))?)
}

impl Flow {
    pub fn load(weights: &Weights) -> Result<Self> {
        let mut blocks = Vec::with_capacity(BLOCKS);
        for index in 0..BLOCKS {
            let name = format!("{NAME}.res_blocks.{index}");
            blocks.push(Block {
                norm: weights.layer_norm(&format!("{name}.in_ln"), NORM_EPS)?,
                first: weights.linear(&format!("{name}.mlp.0"), true)?,
                second: weights.linear(&format!("{name}.mlp.2"), true)?,
                modulation: weights.linear(&format!("{name}.adaLN_modulation.1"), true)?,
            });
        }
        let plain = LayerNorm::new(
            Tensor::ones(WIDTH, DType::F32, &Device::Cpu)?,
            Tensor::zeros(WIDTH, DType::F32, &Device::Cpu)?,
            NORM_EPS,
        );
        let time = ((time_embedding(weights, 0, 0.0)? + time_embedding(weights, 1, 1.0)?)? / 2.0)?;
        Ok(Self {
            condition: weights.linear(&format!("{NAME}.cond_embed"), true)?,
            input: weights.linear(&format!("{NAME}.input_proj"), true)?,
            blocks,
            last_norm: plain,
            last_linear: weights.linear(&format!("{NAME}.final_layer.linear"), true)?,
            last_modulation: weights
                .linear(&format!("{NAME}.final_layer.adaLN_modulation.1"), true)?,
            time,
        })
    }

    pub fn latent(&self, thought: &Tensor, noise: &Tensor) -> Result<Tensor> {
        let mood = self
            .time
            .broadcast_add(&self.condition.forward(thought)?)?
            .silu()?;
        let mut hidden = self.input.forward(noise)?;
        for block in &self.blocks {
            let parts = block.modulation.forward(&mood)?;
            let shift = parts.narrow(D::Minus1, 0, WIDTH)?;
            let scale = parts.narrow(D::Minus1, WIDTH, WIDTH)?;
            let gate = parts.narrow(D::Minus1, 2 * WIDTH, WIDTH)?;
            let inner = modulate(&block.norm.forward(&hidden)?, &shift, &scale)?;
            let inner = block
                .second
                .forward(&block.first.forward(&inner)?.silu()?)?;
            hidden = (hidden + inner.broadcast_mul(&gate)?)?;
        }
        let parts = self.last_modulation.forward(&mood)?;
        let shift = parts.narrow(D::Minus1, 0, WIDTH)?;
        let scale = parts.narrow(D::Minus1, WIDTH, WIDTH)?;
        let turned = modulate(&self.last_norm.forward(&hidden)?, &shift, &scale)?;
        noise + self.last_linear.forward(&turned)?
    }
}
