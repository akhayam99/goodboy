use super::audio_process::{code, read_scoped, SCOPE_GLOBAL, SYSTEM_OBJECT};

const SCOPE_OUTPUT: u32 = code(b"outp");
const DEFAULT_OUTPUT: u32 = code(b"dOut");
const TRANSPORT: u32 = code(b"tran");
const DATA_SOURCE: u32 = code(b"ssrc");
const BUILT_IN: u32 = code(b"bltn");
const INTERNAL_SPEAKER: u32 = code(b"ispk");

fn is_own_speaker(transport: Option<u32>, source: Option<u32>) -> bool {
    transport == Some(BUILT_IN) && source == Some(INTERNAL_SPEAKER)
}

pub(crate) fn is_on_own_speakers() -> bool {
    let Some(device) = read_scoped(SYSTEM_OBJECT, DEFAULT_OUTPUT, SCOPE_GLOBAL, 0_u32) else {
        return false;
    };
    is_own_speaker(
        read_scoped(device, TRANSPORT, SCOPE_GLOBAL, 0_u32),
        read_scoped(device, DATA_SOURCE, SCOPE_OUTPUT, 0_u32),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_speaker_inside_the_mac_counts() {
        let headphones = code(b"hdpn");
        let bluetooth = code(b"blue");
        assert!(is_own_speaker(Some(BUILT_IN), Some(INTERNAL_SPEAKER)));
        assert!(!is_own_speaker(Some(BUILT_IN), Some(headphones)));
        assert!(!is_own_speaker(Some(bluetooth), Some(INTERNAL_SPEAKER)));
        assert!(!is_own_speaker(Some(BUILT_IN), None));
        assert!(!is_own_speaker(None, None));
    }
}
