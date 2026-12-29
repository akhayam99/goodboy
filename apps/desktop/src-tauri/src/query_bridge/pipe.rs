use std::ffi::OsStr;
use std::time::Duration;

use super::protocol::{QueryRequest, QueryResponse};
use crate::proc::windows_pipe::call;

const PATIENCE: Duration = Duration::from_secs(10);

pub(super) fn ask(name: &OsStr, request: &QueryRequest) -> Result<QueryResponse, String> {
    let pipe = call(name, PATIENCE)
        .map_err(|error| format!("no answer from Goodboy at {}: {error}", name.display()))?;
    super::cli::exchange(pipe, request)
}
