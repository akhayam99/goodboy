use std::path::Path;

use candle_core::{IndexOp, Result, Tensor};

use super::attention::HEAD_WIDTH;
use super::lm::HEADS;
use super::weights::Weights;

pub struct Voice {
    keys: Vec<Tensor>,
    values: Vec<Tensor>,
    known: usize,
}

impl Voice {
    pub fn load(path: &Path, layers: usize) -> Result<Self> {
        let file = Weights::open(path)?;
        let stored = (0..)
            .take_while(|layer| file.has(&format!("transformer.layers.{layer}.self_attn/cache")))
            .count();
        if stored != layers {
            candle_core::bail!("the voice holds {stored} layers, the model has {layers}");
        }
        let mut keys = Vec::with_capacity(layers);
        let mut values = Vec::with_capacity(layers);
        let mut known = 0;
        for layer in 0..layers {
            let name = format!("transformer.layers.{layer}.self_attn");
            let cache = file.tensor(&format!("{name}/cache"))?;
            let offset = file.number(&format!("{name}/offset"))?;
            let pad = file.number(&format!("{name}/pad"))?;
            let (pair, batch, room, heads, width) = cache.dims5()?;
            let is_shaped = pair == 2 && batch == 1 && heads == HEADS && width == HEAD_WIDTH;
            let is_filled = offset > 0 && offset as usize <= room && pad == 0;
            let is_steady = layer == 0 || offset as usize == known;
            if !is_shaped || !is_filled || !is_steady {
                candle_core::bail!("the voice memory of layer {layer} has an unexpected shape");
            }
            known = offset as usize;
            let seen = |half: usize| {
                cache
                    .i(half)?
                    .narrow(1, 0, known)?
                    .transpose(1, 2)?
                    .contiguous()
            };
            keys.push(seen(0)?);
            values.push(seen(1)?);
        }
        Ok(Self {
            keys,
            values,
            known,
        })
    }

    pub fn layers(&self) -> usize {
        self.keys.len()
    }

    pub fn known(&self) -> usize {
        self.known
    }

    pub fn keys(&self, layer: usize) -> &Tensor {
        &self.keys[layer]
    }

    pub fn values(&self, layer: usize) -> &Tensor {
        &self.values[layer]
    }
}
