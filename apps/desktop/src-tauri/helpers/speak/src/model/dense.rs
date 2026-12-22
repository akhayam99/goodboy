use candle_core::{Device, Result, Tensor};
use rayon::prelude::*;

const LANES: usize = 16;
const ROWS_PER_TASK: usize = 64;

pub struct Dense {
    rows: usize,
    cols: usize,
    halves: Vec<u16>,
}

pub fn widen(half: u16) -> f32 {
    f32::from_bits(u32::from(half) << 16)
}

fn dot(halves: &[u16], input: &[f32]) -> f32 {
    let (weights, last_weights) = halves.as_chunks::<LANES>();
    let (values, last_values) = input.as_chunks::<LANES>();
    let mut sums = [0.0_f32; LANES];
    for (weight, value) in weights.iter().zip(values) {
        for lane in 0..LANES {
            sums[lane] += widen(weight[lane]) * value[lane];
        }
    }
    let rest: f32 = last_weights
        .iter()
        .zip(last_values)
        .map(|(weight, value)| widen(*weight) * value)
        .sum();
    sums.iter().sum::<f32>() + rest
}

impl Dense {
    pub fn new(rows: usize, cols: usize, bytes: &[u8]) -> Result<Self> {
        if bytes.len() != rows * cols * 2 {
            candle_core::bail!("a half precision matrix has the wrong size");
        }
        let halves = bytes
            .as_chunks::<2>()
            .0
            .iter()
            .map(|pair| u16::from_le_bytes(*pair))
            .collect();
        Ok(Self { rows, cols, halves })
    }

    fn one(&self, input: &[f32]) -> Vec<f32> {
        let mut output = vec![0.0_f32; self.rows];
        output
            .par_chunks_mut(ROWS_PER_TASK)
            .zip(self.halves.par_chunks(ROWS_PER_TASK * self.cols))
            .for_each(|(outputs, halves)| {
                for (output, row) in outputs.iter_mut().zip(halves.chunks_exact(self.cols)) {
                    *output = dot(row, input);
                }
            });
        output
    }

    fn widened(&self) -> Result<Tensor> {
        let mut full = vec![0.0_f32; self.halves.len()];
        full.par_chunks_mut(ROWS_PER_TASK * self.cols)
            .zip(self.halves.par_chunks(ROWS_PER_TASK * self.cols))
            .for_each(|(full, halves)| {
                for (value, half) in full.iter_mut().zip(halves) {
                    *value = widen(*half);
                }
            });
        Tensor::from_vec(full, (self.rows, self.cols), &Device::Cpu)
    }

    pub fn forward(&self, input: &Tensor) -> Result<Tensor> {
        let (batch, steps, cols) = input.dims3()?;
        if cols != self.cols {
            candle_core::bail!("a matrix got {cols} values and wants {}", self.cols);
        }
        if batch * steps == 1 {
            let values = input.flatten_all()?.to_vec1::<f32>()?;
            return Tensor::from_vec(self.one(&values), (1, 1, self.rows), &Device::Cpu);
        }
        input
            .reshape((batch * steps, cols))?
            .matmul(&self.widened()?.t()?)?
            .reshape((batch, steps, self.rows))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn halves_of(values: &[f32]) -> Vec<u8> {
        values
            .iter()
            .flat_map(|value| ((value.to_bits() >> 16) as u16).to_le_bytes())
            .collect()
    }

    #[test]
    fn one_row_of_input_gives_the_same_numbers_as_many() {
        let weights: Vec<f32> = (0..3 * 40).map(|index| (index % 7) as f32 - 3.0).collect();
        let dense = Dense::new(3, 40, &halves_of(&weights)).expect("dense");
        let input: Vec<f32> = (0..40).map(|index| index as f32 * 0.25).collect();
        let single = Tensor::from_vec(input.clone(), (1, 1, 40), &Device::Cpu).expect("input");
        let doubled = Tensor::from_vec([input.clone(), input].concat(), (1, 2, 40), &Device::Cpu)
            .expect("input");
        let one = dense
            .forward(&single)
            .and_then(|output| output.flatten_all()?.to_vec1::<f32>())
            .expect("one");
        let two = dense
            .forward(&doubled)
            .and_then(|output| output.flatten_all()?.to_vec1::<f32>())
            .expect("two");
        assert_eq!(one.len(), 3);
        for (index, value) in one.iter().enumerate() {
            assert!((value - two[index]).abs() < 1e-3);
            assert!((value - two[index + 3]).abs() < 1e-3);
        }
    }

    #[test]
    fn a_matrix_of_the_wrong_size_is_refused() {
        assert!(Dense::new(2, 2, &[0; 6]).is_err());
    }
}
