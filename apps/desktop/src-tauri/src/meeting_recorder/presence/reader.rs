use std::sync::Arc;

#[cfg(target_os = "macos")]
use super::machine::Flag;
use super::machine::Sample;

pub(crate) trait Reader: Send + Sync {
    fn read(&self) -> Option<Vec<Sample>>;
}

#[cfg(target_os = "macos")]
struct CoreAudioReader;

#[cfg(target_os = "macos")]
fn flag_of(running: crate::platform::audio_process::Running) -> Flag {
    use crate::platform::audio_process::Running;
    match running {
        Running::Yes => Flag::Yes,
        Running::No => Flag::No,
        Running::Unknown => Flag::Unknown,
    }
}

#[cfg(target_os = "macos")]
pub(super) fn samples_of(reading: crate::platform::audio_process::Reading) -> Option<Vec<Sample>> {
    use crate::platform::audio_process::Reading;
    match reading {
        Reading::Unknown => None,
        Reading::Known(processes) => Some(
            processes
                .into_iter()
                .filter(|process| !process.is_ours)
                .map(|process| Sample {
                    bundle_id: process.bundle_id,
                    owner_bundle_id: process.owner_bundle_id,
                    input: flag_of(process.input),
                    output: flag_of(process.output),
                })
                .collect(),
        ),
    }
}

#[cfg(target_os = "macos")]
pub(crate) fn read_processes() -> crate::platform::audio_process::Reading {
    crate::platform::audio_process::read_now(&|id| super::families::family_of(id).is_some())
}

#[cfg(target_os = "macos")]
impl Reader for CoreAudioReader {
    fn read(&self) -> Option<Vec<Sample>> {
        samples_of(read_processes())
    }
}

#[cfg(not(target_os = "macos"))]
struct NoReader;

#[cfg(not(target_os = "macos"))]
impl Reader for NoReader {
    fn read(&self) -> Option<Vec<Sample>> {
        None
    }
}

pub(crate) fn system_reader() -> Arc<dyn Reader> {
    #[cfg(target_os = "macos")]
    {
        Arc::new(CoreAudioReader)
    }
    #[cfg(not(target_os = "macos"))]
    {
        Arc::new(NoReader)
    }
}
