use std::path::Path;

use candle_core::safetensors::MmapedSafetensors;
use candle_core::{DType, Device, Result, Tensor};
use candle_nn::{Conv1d, Conv1dConfig, ConvTranspose1d, ConvTranspose1dConfig, LayerNorm, Linear};

use super::dense::Dense;

pub struct Weights {
    file: MmapedSafetensors,
}

impl Weights {
    pub fn open(path: &Path) -> Result<Self> {
        let file = unsafe { MmapedSafetensors::new(path)? };
        Ok(Self { file })
    }

    pub fn tensor(&self, name: &str) -> Result<Tensor> {
        self.file.load(name, &Device::Cpu)?.to_dtype(DType::F32)
    }

    pub fn dense(&self, name: &str) -> Result<Dense> {
        let view = self.file.get(&format!("{name}.weight"))?;
        let shape = view.shape();
        if view.dtype() != safetensors::Dtype::BF16 || shape.len() != 2 {
            candle_core::bail!("{name} is not a half precision matrix");
        }
        Dense::new(shape[0], shape[1], view.data())
    }

    fn bias(&self, name: &str, has_bias: bool) -> Result<Option<Tensor>> {
        if !has_bias {
            return Ok(None);
        }
        self.tensor(&format!("{name}.bias")).map(Some)
    }

    pub fn linear(&self, name: &str, has_bias: bool) -> Result<Linear> {
        let weight = self.tensor(&format!("{name}.weight"))?;
        Ok(Linear::new(weight, self.bias(name, has_bias)?))
    }

    pub fn layer_norm(&self, name: &str, eps: f64) -> Result<LayerNorm> {
        let weight = self.tensor(&format!("{name}.weight"))?;
        let bias = self.tensor(&format!("{name}.bias"))?;
        Ok(LayerNorm::new(weight, bias, eps))
    }

    pub fn conv(&self, name: &str) -> Result<Conv1d> {
        let weight = self.tensor(&format!("{name}.weight"))?;
        let bias = self.bias(name, true)?;
        Ok(Conv1d::new(weight, bias, Conv1dConfig::default()))
    }

    pub fn conv_transpose(
        &self,
        name: &str,
        stride: usize,
        groups: usize,
        has_bias: bool,
    ) -> Result<ConvTranspose1d> {
        let weight = self.tensor(&format!("{name}.weight"))?;
        let bias = self.bias(name, has_bias)?;
        let config = ConvTranspose1dConfig {
            stride,
            groups,
            ..Default::default()
        };
        Ok(ConvTranspose1d::new(weight, bias, config))
    }
}
