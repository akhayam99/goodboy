use super::manifest::Manifest;
use super::offer::Offer;
pub(crate) use crate::local_model::manager::{
    ModelEvents, ModelManager, ModelSnapshot, ModelState,
};
use crate::local_model::manager::{Plan, Wording};

pub(crate) const WORDING: Wording = Wording {
    noun: "speech model",
    damaged: "Speech engine stopped: the model is damaged. Retry downloads it again.",
    thread: "transcribe-model",
};

fn declined(message: String, model: String) -> Plan {
    Plan::NotOffered { model, message }
}

pub(crate) fn plan_of(manifest: Result<Manifest, String>, offer: Offer) -> Plan {
    let manifest = match manifest {
        Ok(manifest) => manifest,
        Err(message) => return declined(message, String::new()),
    };
    let model = manifest.model.clone();
    if let Offer::No(reason) = offer {
        return declined(reason.to_string(), model);
    }
    if let Err(message) = manifest.validate() {
        return declined(message, model);
    }
    if !manifest.is_published {
        return Plan::Unpublished { model };
    }
    Plan::Files {
        model,
        specs: vec![manifest.spec()],
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn manifest(is_published: bool) -> Manifest {
        Manifest {
            model: "large-v3-turbo".to_string(),
            file_name: "ggml-harborline-turbo.bin".to_string(),
            url: "https://github.com/acme/ledger-core/releases/download/models-v1/m.bin"
                .to_string(),
            sha256: "ab".repeat(32),
            size_bytes: 300_000,
            license_file_name: "LICENSE.txt".to_string(),
            license_url: "https://github.com/acme/ledger-core/releases/download/models-v1/l.txt"
                .to_string(),
            is_published,
        }
    }

    #[test]
    fn a_published_manifest_on_an_offered_system_is_one_file_to_fetch() {
        let plan = plan_of(Ok(manifest(true)), Offer::Yes);
        assert_eq!(
            plan,
            Plan::Files {
                model: "large-v3-turbo".to_string(),
                specs: vec![manifest(true).spec()]
            }
        );
    }

    #[test]
    fn an_unpublished_manifest_is_never_fetched() {
        assert_eq!(
            plan_of(Ok(manifest(false)), Offer::Yes),
            Plan::Unpublished {
                model: "large-v3-turbo".to_string()
            }
        );
    }

    #[test]
    fn a_system_that_is_not_offered_says_why() {
        assert_eq!(
            plan_of(
                Ok(manifest(true)),
                Offer::No("Meeting transcripts need macOS.")
            ),
            declined(
                "Meeting transcripts need macOS.".to_string(),
                "large-v3-turbo".to_string()
            )
        );
    }

    #[test]
    fn a_broken_manifest_is_not_offered() {
        let plan = plan_of(
            Err("the model manifest is unreadable".to_string()),
            Offer::Yes,
        );
        assert!(matches!(plan, Plan::NotOffered { .. }));
        let mut wrong = manifest(true);
        wrong.sha256 = "abc".to_string();
        assert!(matches!(
            plan_of(Ok(wrong), Offer::Yes),
            Plan::NotOffered { .. }
        ));
    }
}
