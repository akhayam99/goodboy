use std::collections::HashMap;
use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::path::Path;

use candle_core::{Device, Result, Tensor};
use candle_nn::{Conv1d, Conv1dConfig, ConvTranspose1d, ConvTranspose1dConfig, LayerNorm, Linear};
use serde::Deserialize;

use super::dense::{widen, Dense};

const MAX_HEADER_BYTES: u64 = 16 * 1024 * 1024;
const LENGTH_BYTES: u64 = 8;
const HALF: &str = "BF16";
const FULL: &str = "F32";
const WHOLE: &str = "I64";

#[derive(Deserialize)]
struct Entry {
    dtype: String,
    shape: Vec<usize>,
    data_offsets: (u64, u64),
}

pub struct Weights {
    file: File,
    entries: HashMap<String, Entry>,
    start: u64,
    end: u64,
}

fn told(error: impl std::fmt::Display) -> candle_core::Error {
    candle_core::Error::Msg(error.to_string())
}

fn width_of(dtype: &str) -> Result<usize> {
    match dtype {
        HALF => Ok(2),
        FULL => Ok(4),
        WHOLE => Ok(8),
        other => candle_core::bail!("the weights hold {other}, which this helper does not read"),
    }
}

impl Weights {
    pub fn open(path: &Path) -> Result<Self> {
        let mut file = File::open(path).map_err(told)?;
        let end = file.metadata().map_err(told)?.len();
        let mut length = [0_u8; LENGTH_BYTES as usize];
        file.read_exact(&mut length).map_err(told)?;
        let length = u64::from_le_bytes(length);
        if length > MAX_HEADER_BYTES || LENGTH_BYTES + length > end {
            candle_core::bail!("the weights header has an unreasonable size");
        }
        let mut header = vec![0_u8; length as usize];
        file.read_exact(&mut header).map_err(told)?;
        let mut fields: HashMap<String, serde_json::Value> =
            serde_json::from_slice(&header).map_err(told)?;
        fields.remove("__metadata__");
        let mut entries = HashMap::with_capacity(fields.len());
        for (name, field) in fields {
            entries.insert(name, serde_json::from_value(field).map_err(told)?);
        }
        Ok(Self {
            file,
            entries,
            start: LENGTH_BYTES + length,
            end,
        })
    }

    pub fn has(&self, name: &str) -> bool {
        self.entries.contains_key(name)
    }

    pub fn layer_count(&self) -> usize {
        (0..)
            .take_while(|index| {
                self.has(&format!("flow_lm.transformer.layers.{index}.norm1.weight"))
            })
            .count()
    }

    fn bytes(&self, name: &str) -> Result<(&Entry, Vec<u8>)> {
        let Some(entry) = self.entries.get(name) else {
            candle_core::bail!("the weights have no {name}");
        };
        let (from, to) = entry.data_offsets;
        let count: usize = entry.shape.iter().product();
        let is_inside = from <= to && self.start + to <= self.end;
        if !is_inside || (to - from) as usize != count * width_of(&entry.dtype)? {
            candle_core::bail!("{name} does not fit its place in the weights");
        }
        let mut bytes = vec![0_u8; (to - from) as usize];
        let mut file = &self.file;
        file.seek(SeekFrom::Start(self.start + from))
            .map_err(told)?;
        file.read_exact(&mut bytes).map_err(told)?;
        Ok((entry, bytes))
    }

    pub fn tensor(&self, name: &str) -> Result<Tensor> {
        let (entry, bytes) = self.bytes(name)?;
        let values: Vec<f32> = match entry.dtype.as_str() {
            HALF => bytes
                .as_chunks::<2>()
                .0
                .iter()
                .map(|pair| widen(u16::from_le_bytes(*pair)))
                .collect(),
            FULL => bytes
                .as_chunks::<4>()
                .0
                .iter()
                .map(|four| f32::from_le_bytes(*four))
                .collect(),
            _ => candle_core::bail!("{name} is not made of fractions"),
        };
        Tensor::from_vec(values, entry.shape.as_slice(), &Device::Cpu)
    }

    pub fn number(&self, name: &str) -> Result<i64> {
        let (entry, bytes) = self.bytes(name)?;
        match (entry.dtype.as_str(), bytes.as_chunks::<8>().0.first()) {
            (WHOLE, Some(eight)) => Ok(i64::from_le_bytes(*eight)),
            _ => candle_core::bail!("{name} is not a whole number"),
        }
    }

    pub fn dense(&self, name: &str) -> Result<Dense> {
        let (entry, bytes) = self.bytes(&format!("{name}.weight"))?;
        if entry.dtype != HALF || entry.shape.len() != 2 {
            candle_core::bail!("{name} is not a half precision matrix");
        }
        Dense::new(entry.shape[0], entry.shape[1], &bytes)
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

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn file_with(header: &str, data: &[u8]) -> std::path::PathBuf {
        let name = format!(
            "goodboy-speak-weights-{}-{}.safetensors",
            std::process::id(),
            header.len() + data.len()
        );
        let path = std::env::temp_dir().join(name);
        let mut file = File::create(&path).expect("a file");
        file.write_all(&(header.len() as u64).to_le_bytes())
            .and_then(|()| file.write_all(header.as_bytes()))
            .and_then(|()| file.write_all(data))
            .expect("written");
        path
    }

    #[test]
    fn half_and_full_fractions_and_whole_numbers_are_read() {
        let header = r#"{"__metadata__":{"a":"b"},"half":{"dtype":"BF16","shape":[2],"data_offsets":[0,4]},"full":{"dtype":"F32","shape":[1],"data_offsets":[4,8]},"whole":{"dtype":"I64","shape":[1],"data_offsets":[8,16]}}"#;
        let mut data = Vec::new();
        data.extend_from_slice(&((1.5_f32.to_bits() >> 16) as u16).to_le_bytes());
        data.extend_from_slice(&(((-2.0_f32).to_bits() >> 16) as u16).to_le_bytes());
        data.extend_from_slice(&0.25_f32.to_le_bytes());
        data.extend_from_slice(&84_i64.to_le_bytes());
        let path = file_with(header, &data);
        let weights = Weights::open(&path).expect("opens");
        let half = weights
            .tensor("half")
            .and_then(|half| half.to_vec1::<f32>());
        let full = weights
            .tensor("full")
            .and_then(|full| full.to_vec1::<f32>());
        assert_eq!(half.expect("half"), vec![1.5, -2.0]);
        assert_eq!(full.expect("full"), vec![0.25]);
        assert_eq!(weights.number("whole").expect("whole"), 84);
        assert!(weights.tensor("missing").is_err());
        assert!(weights.tensor("whole").is_err());
        std::fs::remove_file(path).expect("removed");
    }

    #[test]
    fn a_tensor_that_points_outside_the_file_is_refused() {
        let header = r#"{"half":{"dtype":"BF16","shape":[4],"data_offsets":[0,8]}}"#;
        let path = file_with(header, &[0; 4]);
        let weights = Weights::open(&path).expect("opens");
        assert!(weights.tensor("half").is_err());
        std::fs::remove_file(path).expect("removed");
    }

    #[test]
    fn a_header_longer_than_the_file_is_refused() {
        let path = std::env::temp_dir().join(format!(
            "goodboy-speak-weights-{}-short.safetensors",
            std::process::id()
        ));
        std::fs::write(&path, 4_096_u64.to_le_bytes()).expect("written");
        assert!(Weights::open(&path).is_err());
        std::fs::remove_file(path).expect("removed");
    }

    fn header_of_layers(count: usize) -> String {
        let fields: Vec<String> = (0..count)
            .map(|index| {
                format!(
                    r#""flow_lm.transformer.layers.{index}.norm1.weight":{{"dtype":"F32","shape":[1],"data_offsets":[0,4]}}"#
                )
            })
            .collect();
        format!("{{{}}}", fields.join(","))
    }

    #[test]
    fn the_layers_of_the_model_are_counted_from_its_header() {
        for count in [0, 5, 6, 24] {
            let path = file_with(&header_of_layers(count), &[0; 4]);
            let weights = Weights::open(&path).expect("opens");
            assert_eq!(weights.layer_count(), count);
            std::fs::remove_file(path).expect("removed");
        }
    }

    #[test]
    fn a_gap_in_the_layers_stops_the_count() {
        let header = header_of_layers(3).replace("layers.1.", "layers.9.");
        let path = file_with(&header, &[0; 4]);
        let weights = Weights::open(&path).expect("opens");
        assert_eq!(weights.layer_count(), 1);
        std::fs::remove_file(path).expect("removed");
    }
}
