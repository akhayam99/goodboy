use serde::Deserialize;

use crate::meeting_recorder::download::ModelSpec;

const RAW: &str = include_str!("voices-manifest.json");
const MODEL_HOST: &str = "github.com";

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct VoiceFile {
    pub file_name: String,
    pub url: String,
    pub sha256: String,
    pub size_bytes: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Voice {
    pub language: String,
    pub voice: String,
    pub model: VoiceFile,
    pub speaker: VoiceFile,
    pub tokenizer: VoiceFile,
    pub license_file_name: String,
    pub license_url: String,
    pub is_published: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
pub(crate) struct Manifest {
    pub voices: Vec<Voice>,
}

fn host_of(url: &str) -> Option<&str> {
    url.strip_prefix("https://")
        .and_then(|rest| rest.split('/').next())
}

fn is_plain_name(name: &str) -> bool {
    !name.is_empty() && name != "." && name != ".." && !name.contains(['/', '\\', '\0'])
}

pub(crate) fn is_language_code(value: &str) -> bool {
    value.len() == 2
        && value
            .chars()
            .all(|character| character.is_ascii_lowercase())
}

pub(crate) fn parse(raw: &str) -> Result<Manifest, String> {
    serde_json::from_str(raw).map_err(|error| format!("the voice manifest is unreadable: {error}"))
}

pub(crate) fn current() -> Result<Manifest, String> {
    parse(RAW)
}

impl VoiceFile {
    fn validate(&self) -> Result<(), String> {
        let is_hex = self.sha256.len() == 64 && self.sha256.chars().all(|c| c.is_ascii_hexdigit());
        if !is_hex {
            return Err("a voice checksum is not a sha256 digest".to_string());
        }
        if self.size_bytes == 0 {
            return Err("a voice file size is zero".to_string());
        }
        if !is_plain_name(&self.file_name) {
            return Err("a voice file name is not a plain file name".to_string());
        }
        if host_of(&self.url) != Some(MODEL_HOST) {
            return Err(format!("the voice is not served from {MODEL_HOST}"));
        }
        Ok(())
    }

    fn spec(&self) -> ModelSpec {
        ModelSpec {
            file_name: self.file_name.clone(),
            url: self.url.clone(),
            sha256: self.sha256.clone(),
            size_bytes: self.size_bytes,
        }
    }
}

impl Voice {
    pub(crate) fn validate(&self) -> Result<(), String> {
        if !is_language_code(&self.language) {
            return Err("a voice language is not a two letter code".to_string());
        }
        if !self.is_published {
            return Ok(());
        }
        let files = [&self.model, &self.speaker, &self.tokenizer];
        for file in files {
            file.validate()?;
        }
        let has_twins = self.model.file_name == self.speaker.file_name
            || self.model.file_name == self.tokenizer.file_name
            || self.speaker.file_name == self.tokenizer.file_name;
        if has_twins {
            return Err("two voice files share a name".to_string());
        }
        if !is_plain_name(&self.license_file_name) || host_of(&self.license_url) != Some(MODEL_HOST)
        {
            return Err("the voice licence is not a plain file on the model host".to_string());
        }
        Ok(())
    }

    pub(crate) fn specs(&self) -> Vec<ModelSpec> {
        vec![
            self.model.spec(),
            self.tokenizer.spec(),
            self.speaker.spec(),
        ]
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn italian() -> Voice {
        let manifest = current().expect("the manifest parses");
        manifest.voices.into_iter().next().expect("one voice")
    }

    #[test]
    fn the_shipped_manifest_publishes_every_voice_but_french() {
        let manifest = current().expect("the manifest parses");
        let named: Vec<(&str, &str)> = manifest
            .voices
            .iter()
            .map(|voice| (voice.language.as_str(), voice.voice.as_str()))
            .collect();
        assert_eq!(
            named,
            vec![
                ("it", "giovanni"),
                ("en", "alba"),
                ("es", "lola"),
                ("fr", "estelle"),
                ("de", "juergen"),
            ]
        );
        for voice in &manifest.voices {
            assert_eq!(voice.is_published, voice.language != "fr");
            assert_eq!(voice.validate(), Ok(()));
        }
    }

    #[test]
    fn every_voice_pins_its_own_digests_and_a_release_name_of_its_own() {
        let manifest = current().expect("the manifest parses");
        let mut urls = Vec::new();
        let mut digests = Vec::new();
        for voice in &manifest.voices {
            let code = &voice.language;
            assert!(voice
                .model
                .url
                .ends_with(&format!("/model-{code}.safetensors")));
            assert!(voice
                .speaker
                .url
                .ends_with(&format!("/voice-{code}.safetensors")));
            assert!(voice
                .tokenizer
                .url
                .ends_with(&format!("/tokenizer-{code}.json")));
            assert_eq!(voice.model.file_name, "model.safetensors");
            assert_eq!(
                voice.speaker.file_name,
                format!("{}.safetensors", voice.voice)
            );
            assert_eq!(voice.tokenizer.file_name, "tokenizer.json");
            assert_eq!(voice.license_file_name, "LICENSE-pocket-tts.txt");
            for file in [&voice.model, &voice.speaker, &voice.tokenizer] {
                urls.push(file.url.clone());
                digests.push(file.sha256.clone());
            }
        }
        let count = urls.len();
        urls.sort();
        urls.dedup();
        digests.sort();
        digests.dedup();
        assert_eq!(urls.len(), count);
        assert_eq!(digests.len(), count);
        let licences: Vec<&str> = manifest
            .voices
            .iter()
            .map(|voice| voice.license_url.as_str())
            .collect();
        assert!(licences.windows(2).all(|pair| pair[0] == pair[1]));
    }

    #[test]
    fn the_shipped_voice_pins_three_files_by_size_and_digest() {
        let voice = italian();
        assert_eq!(voice.model.file_name, "model.safetensors");
        assert_eq!(voice.model.size_bytes, 672_178_676);
        assert_eq!(
            voice.model.sha256,
            "6a751f14c46c6d623d5bfc105cd816c1b96d37dd4566553032d940187bfd2944"
        );
        assert_eq!(voice.speaker.file_name, "giovanni.safetensors");
        assert_eq!(voice.speaker.size_bytes, 16_522_552);
        assert_eq!(
            voice.speaker.sha256,
            "5f393cc6b48c14dfacb7f802a02a72f4f5bb06bc8f07c11efc781b2ef68421ae"
        );
        assert_eq!(voice.tokenizer.file_name, "tokenizer.json");
        assert_eq!(voice.tokenizer.size_bytes, 246_586);
        assert_eq!(
            voice.tokenizer.sha256,
            "4bc1c0d4d54f9480183e94c94cfabf74fd89b0912537d4ef607d1982c4a381ec"
        );
    }

    #[test]
    fn the_shipped_voice_becomes_valid_by_flipping_one_flag() {
        let mut voice = italian();
        voice.is_published = true;
        assert_eq!(voice.validate(), Ok(()));
        for url in [
            &voice.model.url,
            &voice.speaker.url,
            &voice.tokenizer.url,
            &voice.license_url,
        ] {
            assert!(url.contains("/releases/download/models-voice-"));
        }
    }

    #[test]
    fn the_files_load_in_the_order_model_tokenizer_voice() {
        let names: Vec<String> = italian()
            .specs()
            .into_iter()
            .map(|spec| spec.file_name)
            .collect();
        assert_eq!(
            names,
            vec![
                "model.safetensors",
                "tokenizer.json",
                "giovanni.safetensors"
            ]
        );
    }

    #[test]
    fn a_published_voice_needs_digests_sizes_plain_names_and_the_model_host() {
        let mut voice = italian();
        voice.is_published = true;
        let mut wrong = voice.clone();
        wrong.speaker.sha256 = "abc".to_string();
        assert!(wrong.validate().is_err());
        let mut wrong = voice.clone();
        wrong.tokenizer.size_bytes = 0;
        assert!(wrong.validate().is_err());
        let mut wrong = voice.clone();
        wrong.model.url = "https://cdn.northwind.dev/model.safetensors".to_string();
        assert!(wrong.validate().is_err());
        let mut wrong = voice.clone();
        wrong.model.file_name = "../model.safetensors".to_string();
        assert!(wrong.validate().is_err());
        let mut wrong = voice.clone();
        wrong.tokenizer.file_name = wrong.model.file_name.clone();
        assert!(wrong.validate().is_err());
        let mut wrong = voice;
        wrong.license_url = "http://github.com/acme/licence.txt".to_string();
        assert!(wrong.validate().is_err());
    }

    #[test]
    fn a_language_is_two_lowercase_letters_published_or_not() {
        let mut voice = italian();
        voice.language = "it-IT".to_string();
        assert!(voice.validate().is_err());
        assert!(is_language_code("en"));
        assert!(!is_language_code("EN"));
        assert!(!is_language_code("auto"));
    }

    #[test]
    fn a_broken_manifest_is_an_error_and_not_a_panic() {
        assert!(parse("{").is_err());
    }
}
