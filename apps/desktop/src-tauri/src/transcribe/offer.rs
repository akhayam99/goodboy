#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Offer {
    Yes,
    No(&'static str),
}

pub(crate) struct OfferParams<'a> {
    pub os: &'a str,
    pub arch: &'a str,
    pub is_helper_present: bool,
}

pub(crate) fn offer_of(params: OfferParams<'_>) -> Offer {
    if params.os != "macos" {
        return Offer::No("Meeting transcripts need macOS.");
    }
    if params.arch != "aarch64" {
        return Offer::No("Meeting transcripts need a Mac with Apple silicon.");
    }
    if !params.is_helper_present {
        return Offer::No("The speech engine is not part of this build.");
    }
    Offer::Yes
}

#[cfg(test)]
mod tests {
    use super::*;

    fn params<'a>(os: &'a str, arch: &'a str, is_helper_present: bool) -> OfferParams<'a> {
        OfferParams {
            os,
            arch,
            is_helper_present,
        }
    }

    #[test]
    fn apple_silicon_with_the_helper_is_offered() {
        assert_eq!(offer_of(params("macos", "aarch64", true)), Offer::Yes);
    }

    #[test]
    fn linux_and_windows_are_not_offered() {
        for os in ["linux", "windows"] {
            assert!(matches!(offer_of(params(os, "x86_64", true)), Offer::No(_)));
        }
    }

    #[test]
    fn an_intel_mac_is_not_offered() {
        let offer = offer_of(params("macos", "x86_64", true));
        assert_eq!(
            offer,
            Offer::No("Meeting transcripts need a Mac with Apple silicon.")
        );
    }

    #[test]
    fn a_build_without_the_helper_is_not_offered() {
        let offer = offer_of(params("macos", "aarch64", false));
        assert_eq!(
            offer,
            Offer::No("The speech engine is not part of this build.")
        );
    }
}
