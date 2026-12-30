use serde::Deserialize;

use super::words::{is_risky_entry, is_secret_text, tokens};

type Phrases = &'static [&'static [&'static str]];

const HARMLESS_WHOLE: Phrases = &[
    &["preview"],
    &["back"],
    &["go", "back"],
    &["anteprima"],
    &["indietro"],
    &["torna", "indietro"],
    &["vorschau"],
    &["zuruck"],
    &["apercu"],
    &["previsualiser"],
    &["retour"],
    &["vista", "previa"],
    &["previsualizar"],
    &["volver"],
    &["atras"],
    &["previsualizacao"],
    &["visualizar"],
    &["voltar"],
];

const HARMLESS_START: Phrases = &[
    &["edit"],
    &["show"],
    &["expand"],
    &["modifica"],
    &["mostra"],
    &["espandi"],
    &["bearbeiten"],
    &["anzeigen"],
    &["aufklappen"],
    &["modifier"],
    &["afficher"],
    &["developper"],
    &["editar"],
    &["mostrar"],
    &["expandir"],
];

const LEAVES_EDITOR: Phrases = &[
    &["cancel"],
    &["close"],
    &["annulla"],
    &["chiudi"],
    &["abbrechen"],
    &["schliessen"],
    &["annuler"],
    &["fermer"],
    &["cancelar"],
    &["cerrar"],
    &["fechar"],
];

const SAVES: Phrases = &[
    &["save"],
    &["save", "changes"],
    &["save", "edits"],
    &["save", "description"],
    &["save", "comment"],
    &["save", "page"],
    &["update"],
    &["update", "comment"],
    &["update", "description"],
    &["update", "page"],
    &["salva"],
    &["salva", "modifiche"],
    &["salva", "le", "modifiche"],
    &["aggiorna"],
    &["aggiorna", "commento"],
    &["aggiorna", "descrizione"],
    &["speichern"],
    &["anderungen", "speichern"],
    &["aktualisieren"],
    &["kommentar", "aktualisieren"],
    &["beschreibung", "aktualisieren"],
    &["enregistrer"],
    &["enregistrer", "les", "modifications"],
    &["sauvegarder"],
    &["mettre", "a", "jour"],
    &["guardar"],
    &["guardar", "cambios"],
    &["actualizar"],
    &["actualizar", "comentario"],
    &["actualizar", "descripcion"],
    &["salvar"],
    &["salvar", "alteracoes"],
    &["guardar", "alteracoes"],
    &["atualizar"],
    &["atualizar", "comentario"],
    &["atualizar", "descricao"],
];

const SENDS: Phrases = &[
    &["send"],
    &["send", "message"],
    &["send", "reply"],
    &["reply"],
    &["comment"],
    &["add", "comment"],
    &["post"],
    &["post", "comment"],
    &["post", "reply"],
    &["publish"],
    &["invia"],
    &["invia", "messaggio"],
    &["rispondi"],
    &["commenta"],
    &["aggiungi", "commento"],
    &["pubblica"],
    &["pubblica", "commento"],
    &["senden"],
    &["absenden"],
    &["nachricht", "senden"],
    &["antworten"],
    &["kommentieren"],
    &["veroffentlichen"],
    &["envoyer"],
    &["envoyer", "le", "message"],
    &["repondre"],
    &["commenter"],
    &["publier"],
    &["enviar"],
    &["enviar", "mensaje"],
    &["enviar", "mensagem"],
    &["responder"],
    &["comentar"],
    &["publicar"],
];

const SUBMITS: Phrases = &[
    &["submit"],
    &["inoltra"],
    &["einreichen"],
    &["soumettre"],
    &["submeter"],
];

#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum SaveKind {
    Save,
    Send,
}

fn is_whole(tokens: &[String], table: Phrases) -> bool {
    table.iter().any(|phrase| tokens == *phrase)
}

fn starts_with(tokens: &[String], table: Phrases) -> bool {
    table.iter().any(|phrase| {
        tokens.len() >= phrase.len() && tokens.iter().zip(phrase.iter()).all(|(a, b)| a == b)
    })
}

fn has_word(tokens: &[String], table: Phrases) -> bool {
    table
        .iter()
        .filter(|phrase| phrase.len() == 1)
        .any(|phrase| tokens.iter().any(|token| token == phrase[0]))
}

pub(super) fn is_harmless_name(text: &str) -> bool {
    let words = tokens(text);
    let is_known = is_whole(&words, HARMLESS_WHOLE) || starts_with(&words, HARMLESS_START);
    is_known && !is_risky_entry(text) && !is_secret_text(text)
}

pub(super) fn leaves_an_editor(text: &str) -> bool {
    is_whole(&tokens(text), LEAVES_EDITOR)
}

pub(super) fn sends_a_text(text: &str) -> bool {
    let words = tokens(text);
    [SAVES, SENDS, SUBMITS]
        .iter()
        .any(|table| has_word(&words, table))
}

pub(super) fn save_kind_of(text: &str) -> Option<SaveKind> {
    let words = tokens(text);
    if is_whole(&words, SAVES) {
        return Some(SaveKind::Save);
    }
    is_whole(&words, SENDS).then_some(SaveKind::Send)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn knows_the_harmless_names_in_six_languages() {
        for name in [
            "Preview",
            "Back",
            "Edit",
            "Edit description",
            "Show more",
            "Expand all",
            "Modifica",
            "Vorschau",
            "Bearbeiten",
            "Afficher plus",
            "Editar descripción",
            "Mostrar",
        ] {
            assert!(is_harmless_name(name), "{name}");
        }
    }

    #[test]
    fn leaves_an_unknown_a_risky_and_a_secret_name_out() {
        for name in [
            "",
            "Continue",
            "Next",
            "OK",
            "Preview and publish",
            "Edit and send",
            "Show and delete",
            "Show password",
            "Show API key",
            "Expand and merge",
            "Do not edit",
            "Backup",
        ] {
            assert!(!is_harmless_name(name), "{name}");
        }
    }

    #[test]
    fn cancel_and_close_count_only_as_the_whole_name() {
        assert!(leaves_an_editor("Cancel"));
        assert!(leaves_an_editor("Schließen"));
        for name in ["Cancel order", "Close pull request", "Cancel subscription"] {
            assert!(!leaves_an_editor(name), "{name}");
        }
    }

    #[test]
    fn a_covered_save_needs_the_whole_plain_name() {
        for name in ["Save", "Save changes", "Update comment", "Salva modifiche"] {
            assert_eq!(save_kind_of(name), Some(SaveKind::Save), "{name}");
        }
        for name in ["Send", "Comment", "Reply", "Publish", "Pubblica"] {
            assert_eq!(save_kind_of(name), Some(SaveKind::Send), "{name}");
        }
        for name in [
            "Save and pay",
            "Pay",
            "Delete",
            "Sign in",
            "Approve",
            "Merge",
            "Invite",
            "Send invite",
            "Save and publish",
            "Close with comment",
            "Submit order",
            "Save card",
        ] {
            assert_eq!(save_kind_of(name), None, "{name}");
        }
    }

    #[test]
    fn hears_that_a_dialog_has_a_button_that_sends_its_text() {
        assert!(sends_a_text("Save as draft"));
        assert!(sends_a_text("Submit"));
        assert!(!sends_a_text("Close"));
        assert!(!sends_a_text("Bold"));
    }
}
