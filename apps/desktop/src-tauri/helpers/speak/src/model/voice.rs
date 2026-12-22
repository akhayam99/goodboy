use std::path::Path;

use candle_core::{DType, Device, IndexOp, Result, Tensor};

use super::attention::HEAD_WIDTH;
use super::lm::{HEADS, LAYERS};

pub struct Voice {
    keys: Vec<Tensor>,
    values: Vec<Tensor>,
    known: usize,
}

fn first_number(tensor: &Tensor) -> Result<i64> {
    Ok(tensor.flatten_all()?.to_vec1::<i64>()?[0])
}

impl Voice {
    pub fn load(path: &Path) -> Result<Self> {
        let tensors = candle_core::safetensors::load(path, &Device::Cpu)?;
        let named = |name: String| {
            tensors
                .get(&name)
                .ok_or_else(|| candle_core::Error::Msg(format!("the voice has no {name}")))
        };
        let mut keys = Vec::with_capacity(LAYERS);
        let mut values = Vec::with_capacity(LAYERS);
        let mut known = 0;
        for layer in 0..LAYERS {
            let name = format!("transformer.layers.{layer}.self_attn");
            let cache = named(format!("{name}/cache"))?.to_dtype(DType::F32)?;
            let offset = first_number(named(format!("{name}/offset"))?)?;
            let pad = first_number(named(format!("{name}/pad"))?)?;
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
