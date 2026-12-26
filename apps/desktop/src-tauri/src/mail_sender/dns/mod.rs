mod client;
mod servers;
mod wire;

use std::future::Future;

use super::failure::SenderFailure;
use crate::remote_image::Deadline;

pub(super) use client::Resolver;

#[derive(Debug, PartialEq, Eq)]
pub(super) enum Lookup {
    Texts(Vec<String>),
    Unsupported,
}

pub(super) trait Resolve: Sync {
    fn txt(
        &self,
        name: &str,
        deadline: Deadline,
    ) -> impl Future<Output = Result<Lookup, SenderFailure>> + Send;
}
