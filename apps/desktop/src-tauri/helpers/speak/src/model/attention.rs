use candle_core::{DType, Device, Result, Tensor, D};

pub const HEAD_WIDTH: usize = 64;
const MAX_PERIOD: f64 = 10_000.0;

pub struct Rope {
    rates: Tensor,
}

impl Rope {
    pub fn new() -> Result<Self> {
        let half = HEAD_WIDTH / 2;
        let rates = Tensor::arange(0_u32, half as u32, &Device::Cpu)?
            .to_dtype(DType::F32)?
            .affine(-MAX_PERIOD.ln() * 2.0 / HEAD_WIDTH as f64, 0.0)?
            .exp()?
            .reshape((1, 1, half))?;
        Ok(Self { rates })
    }

    fn turn(&self, input: &Tensor, cos: &Tensor, sin: &Tensor) -> Result<Tensor> {
        let (batch, steps, heads, width) = input.dims4()?;
        let pairs = input.reshape((batch, steps, heads, width / 2, 2))?;
        let real = pairs.narrow(4, 0, 1)?.squeeze(4)?;
        let imaginary = pairs.narrow(4, 1, 1)?.squeeze(4)?;
        let turned_real = (real.broadcast_mul(cos)? - imaginary.broadcast_mul(sin)?)?;
        let turned_imaginary = (real.broadcast_mul(sin)? + imaginary.broadcast_mul(cos)?)?;
        Tensor::stack(&[turned_real, turned_imaginary], 4)?.reshape((batch, steps, heads, width))
    }

    pub fn apply(
        &self,
        queries: &Tensor,
        keys: &Tensor,
        offset: usize,
    ) -> Result<(Tensor, Tensor)> {
        let steps = queries.dim(1)?;
        let times = Tensor::arange(0_u32, steps as u32, &Device::Cpu)?
            .to_dtype(DType::F32)?
            .affine(1.0, offset as f64)?
            .reshape((steps, 1, 1))?;
        let angles = self.rates.broadcast_mul(&times)?;
        let cos = angles.cos()?;
        let sin = angles.sin()?;
        Ok((
            self.turn(queries, &cos, &sin)?,
            self.turn(keys, &cos, &sin)?,
        ))
    }
}

pub struct Heads {
    pub queries: Tensor,
    pub keys: Tensor,
    pub values: Tensor,
}

pub fn split_heads(projected: &Tensor, rope: &Rope, offset: usize) -> Result<Heads> {
    let (batch, steps, width) = projected.dims3()?;
    let heads = width / (3 * HEAD_WIDTH);
    let packed = projected.reshape((batch, steps, 3, heads, HEAD_WIDTH))?;
    let queries = packed.narrow(2, 0, 1)?.squeeze(2)?;
    let keys = packed.narrow(2, 1, 1)?.squeeze(2)?;
    let values = packed.narrow(2, 2, 1)?.squeeze(2)?;
    let (queries, keys) = rope.apply(&queries, &keys, offset)?;
    Ok(Heads {
        queries: queries.transpose(1, 2)?.contiguous()?,
        keys: keys.transpose(1, 2)?.contiguous()?,
        values: values.transpose(1, 2)?.contiguous()?,
    })
}

pub fn past_only(steps: usize, known: usize, window: Option<usize>) -> Result<Tensor> {
    let first = known - steps;
    let mut mask = vec![0.0_f32; steps * known];
    for step in 0..steps {
        let now = first + step;
        for key in 0..known {
            let is_future = key > now;
            let is_too_old = window.is_some_and(|window| key + window <= now);
            if is_future || is_too_old {
                mask[step * known + key] = f32::NEG_INFINITY;
            }
        }
    }
    Tensor::from_vec(mask, (1, 1, steps, known), &Device::Cpu)
}

pub fn attend(
    heads: &Heads,
    keys: &Tensor,
    values: &Tensor,
    mask: Option<&Tensor>,
) -> Result<Tensor> {
    let (batch, head_count, steps, width) = heads.queries.dims4()?;
    let scale = 1.0 / (width as f64).sqrt();
    let scores = (heads.queries.matmul(&keys.transpose(2, 3)?.contiguous()?)? * scale)?;
    let scores = match mask {
        Some(mask) => scores.broadcast_add(mask)?,
        None => scores,
    };
    candle_nn::ops::softmax(&scores, D::Minus1)?
        .matmul(&values.contiguous()?)?
        .transpose(1, 2)?
        .reshape((batch, steps, head_count * width))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_step_sees_itself_and_the_past_only() {
        let mask = past_only(2, 3, None)
            .and_then(|mask| mask.flatten_all()?.to_vec1::<f32>())
            .expect("mask");
        assert_eq!(mask[..3], [0.0, 0.0, f32::NEG_INFINITY]);
        assert_eq!(mask[3..], [0.0, 0.0, 0.0]);
    }

    #[test]
    fn a_window_hides_what_is_too_old() {
        let mask = past_only(1, 4, Some(2))
            .and_then(|mask| mask.flatten_all()?.to_vec1::<f32>())
            .expect("mask");
        assert_eq!(mask, [f32::NEG_INFINITY, f32::NEG_INFINITY, 0.0, 0.0]);
    }
}
