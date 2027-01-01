use std::fmt;
use std::path::PathBuf;
use std::sync::Arc;

use super::files::Roots;

#[derive(Clone)]
pub(crate) struct Grant(Arc<dyn Fn() -> Option<Roots> + Send + Sync>);

impl Grant {
    pub(crate) fn new(read: impl Fn() -> Option<Roots> + Send + Sync + 'static) -> Self {
        Self(Arc::new(read))
    }

    pub(super) fn now(&self) -> Option<Roots> {
        (self.0)()
    }
}

impl fmt::Debug for Grant {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("Grant")
    }
}

impl PartialEq for Grant {
    fn eq(&self, other: &Self) -> bool {
        Arc::ptr_eq(&self.0, &other.0)
    }
}

impl Eq for Grant {}

#[derive(Clone, Copy)]
pub(crate) struct Picking<'a> {
    pub(crate) grant: &'a Grant,
    pub(crate) paths: &'a [PathBuf],
}
