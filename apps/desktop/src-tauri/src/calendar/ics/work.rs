use std::cell::Cell;

const MAX_WORK: u64 = 1_000_000;

pub(crate) struct Work {
    left: Cell<u64>,
}

impl Work {
    pub(crate) fn full() -> Self {
        Self {
            left: Cell::new(MAX_WORK),
        }
    }

    pub(crate) fn spend(&self, cost: usize) -> bool {
        let cost = u64::try_from(cost).unwrap_or(u64::MAX);
        let left = self.left.get().saturating_sub(cost);
        self.left.set(left);
        left > 0
    }

    pub(crate) fn is_spent(&self) -> bool {
        self.left.get() == 0
    }
}
