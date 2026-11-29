use serde::Deserialize;

use crate::meeting_recorder::download::ModelSpec;

const RAW: &str = include_str!("model-manifest.json");
const SPEAKER_RAW: &str = include_str!("speaker-model-manifest.json");
const MODEL_HOST: &str = "github.com";

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Manifest {
    pub model: String,
    pub file_name: String,
    pub url: String,
    pub sha256: String,
    pub size_bytes: u64,
    pub license_file_name: String,
    pub license_url: String,
    pub is_published: bool,
}

fn host_of(url: &str) -> Option<&str> {
    url.strip_prefix("https://")
        .and_then(|rest| rest.split('/').next())
}

fn is_plain_name(name: &str) -> bool {
    !name.is_empty() && name != "." && name != ".." && !name.contains(['/', '\\', '\0'])
}

pub(crate) fn parse(raw: &str) -> Result<Manifest, String> {
    serde_json::from_str(raw).map_err(|error| format!("the model manifest is unreadable: {error}"))
}

pub(crate) fn current() -> Result<Manifest, String> {
    parse(RAW)
}

pub(crate) fn speaker() -> Result<Manifest, String> {
    parse(SPEAKER_RAW)
}

impl Manifest {
    pub(crate) fn validate(&self) -> Result<(), String> {
        if !self.is_published {
            return Ok(());
        }
        let is_hex = self.sha256.len() == 64 && self.sha256.chars().all(|c| c.is_ascii_hexdigit());
        if !is_hex {
            return Err("the model checksum is not a sha256 digest".to_string());
        }
        if self.size_bytes == 0 {
            return Err("the model size is zero".to_string());
        }
        if !is_plain_name(&self.file_name) || !is_plain_name(&self.license_file_name) {
            return Err("a model file name is not a plain file name".to_string());
        }
        for url in [&self.url, &self.license_url] {
            if host_of(url) != Some(MODEL_HOST) {
                return Err(format!("the model is not served from {MODEL_HOST}"));
            }
        }
        Ok(())
    }

    pub(crate) fn spec(&self) -> ModelSpec {
        ModelSpec {
            file_name: self.file_name.clone(),
            url: self.url.clone(),
            sha256: self.sha256.clone(),
            size_bytes: self.size_bytes,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn published() -> Manifest {
        Manifest {
            model: "large-v3-turbo".to_string(),
            file_name: "ggml-large-v3-turbo-q5_0.bin".to_string(),
            url: "https://github.com/acme/ledger-core/releases/download/models-v1/ggml.bin"
                .to_string(),
            sha256: "ab".repeat(32),
            size_bytes: 574_000_000,
            license_file_name: "LICENSE-whisper-model.txt".to_string(),
            license_url:
                "https://github.com/acme/ledger-core/releases/download/models-v1/LICENSE.txt"
                    .to_string(),
            is_published: true,
        }
    }

    #[test]
    fn the_shipped_manifest_parses_and_validates() {
        let manifest = current().expect("the manifest parses");
        assert_eq!(manifest.model, "large-v3-turbo");
        assert_eq!(manifest.validate(), Ok(()));
    }

    #[test]
    fn the_shipped_manifest_names_a_release_tag_and_not_an_app_release() {
        let manifest = current().expect("the manifest parses");
        assert!(manifest.url.contains("/releases/download/models-"));
        assert!(manifest.license_url.contains("/releases/download/models-"));
    }

    #[test]
    fn the_speaker_manifest_parses_validates_and_pins_a_digest_and_a_size() {
        let manifest = speaker().expect("the manifest parses");
        assert_eq!(manifest.validate(), Ok(()));
        assert_eq!(manifest.file_name, "voxceleb_resnet34.onnx");
        assert_eq!(manifest.sha256.len(), 64);
        assert!(manifest.sha256.chars().all(|c| c.is_ascii_hexdigit()));
        assert!(manifest.size_bytes > 20_000_000 && manifest.size_bytes < 40_000_000);
        assert!(manifest.url.contains("/releases/download/models-"));
        assert_ne!(manifest.file_name, current().expect("whisper").file_name);
    }

    #[test]
    fn the_speaker_manifest_becomes_a_valid_published_manifest_by_flipping_one_flag() {
        let mut manifest = speaker().expect("the manifest parses");
        manifest.is_published = true;
        assert_eq!(manifest.validate(), Ok(()));
        assert_eq!(manifest.spec().sha256, manifest.sha256);
    }

    #[test]
    fn a_published_manifest_needs_a_digest_a_size_and_the_model_host() {
        assert_eq!(published().validate(), Ok(()));
        let mut manifest = published();
        manifest.sha256 = "abc".to_string();
        assert!(manifest.validate().is_err());
        let mut manifest = published();
        manifest.size_bytes = 0;
        assert!(manifest.validate().is_err());
        let mut manifest = published();
        manifest.url = "https://cdn.northwind.dev/ggml.bin".to_string();
        assert!(manifest.validate().is_err());
        let mut manifest = published();
        manifest.url = "http://github.com/acme/ggml.bin".to_string();
        assert!(manifest.validate().is_err());
        let mut manifest = published();
        manifest.file_name = "../ggml.bin".to_string();
        assert!(manifest.validate().is_err());
    }

    #[test]
    fn an_unpublished_manifest_is_not_checked() {
        let mut manifest = published();
        manifest.is_published = false;
        manifest.sha256 = String::new();
        manifest.size_bytes = 0;
        assert_eq!(manifest.validate(), Ok(()));
    }

    #[test]
    fn the_spec_carries_the_pinned_digest_and_size() {
        let spec = published().spec();
        assert_eq!(spec.sha256, "ab".repeat(32));
        assert_eq!(spec.size_bytes, 574_000_000);
        assert_eq!(spec.file_name, "ggml-large-v3-turbo-q5_0.bin");
    }

    #[test]
    fn a_broken_manifest_is_an_error_and_not_a_panic() {
        assert!(parse("{").is_err());
    }
}
