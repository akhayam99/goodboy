use serde::Deserialize;

use super::words::{is_risky_entry, is_secret_text, tokens};

const MAX_HARMLESS_WORDS: usize = 3;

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
    &["show", "all"],
    &["expand", "all"],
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

const TITLES: Phrases = &[
    &["title"],
    &["subject"],
    &["heading"],
    &["titolo"],
    &["oggetto"],
    &["titel"],
    &["betreff"],
    &["titre"],
    &["objet"],
    &["sujet"],
    &["titulo"],
    &["asunto"],
    &["assunto"],
];

const PEOPLE: Phrases = &[
    &["to"],
    &["cc"],
    &["bcc"],
    &["ccn"],
    &["recipient"],
    &["recipients"],
    &["people"],
    &["email"],
    &["assignee"],
    &["assignees"],
    &["reviewer"],
    &["reviewers"],
    &["destinatario"],
    &["destinatari"],
    &["destinatarios"],
    &["persone"],
    &["personas"],
    &["pessoas"],
    &["empfanger"],
    &["personen"],
    &["destinataire"],
    &["destinataires"],
    &["personnes"],
];

const REACHES_FURTHER: Phrases = &[
    &["share"],
    &["shared"],
    &["sharing"],
    &["invite"],
    &["condividi"],
    &["condiviso"],
    &["invita"],
    &["teilen"],
    &["freigeben"],
    &["einladen"],
    &["partager"],
    &["inviter"],
    &["compartir"],
    &["invitar"],
    &["compartilhar"],
    &["convidar"],
    &["public"],
    &["publicly"],
    &["everyone"],
    &["anyone"],
    &["everybody"],
    &["all"],
    &["access"],
    &["permission"],
    &["permissions"],
    &["member"],
    &["members"],
    &["role"],
    &["roles"],
    &["collaborator"],
    &["collaborators"],
    &["invitation"],
    &["invitations"],
    &["billing"],
    &["payment"],
    &["payments"],
    &["subscription"],
    &["apply"],
    &["commit"],
    &["finish"],
    &["run"],
    &["pubblico"],
    &["pubblica"],
    &["pubblicamente"],
    &["tutti"],
    &["chiunque"],
    &["accesso"],
    &["permessi"],
    &["membri"],
    &["applica"],
    &["offentlich"],
    &["alle"],
    &["allen"],
    &["jeder"],
    &["zugriff"],
    &["berechtigungen"],
    &["mitglieder"],
    &["anwenden"],
    &["publique"],
    &["publiquement"],
    &["tous"],
    &["acces"],
    &["autorisations"],
    &["membres"],
    &["appliquer"],
    &["publico"],
    &["publicamente"],
    &["todos"],
    &["acceso"],
    &["permisos"],
    &["miembros"],
    &["aplicar"],
    &["acesso"],
    &["permissoes"],
    &["membros"],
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
    &["invia"],
    &["invia", "messaggio"],
    &["senden"],
    &["absenden"],
    &["nachricht", "senden"],
    &["envoyer"],
    &["envoyer", "le", "message"],
    &["enviar"],
    &["enviar", "mensaje"],
    &["enviar", "mensagem"],
];

const REPLIES: Phrases = &[
    &["reply"],
    &["send", "reply"],
    &["comment"],
    &["add", "comment"],
    &["post", "comment"],
    &["post", "reply"],
    &["rispondi"],
    &["commenta"],
    &["aggiungi", "commento"],
    &["pubblica", "commento"],
    &["antworten"],
    &["kommentieren"],
    &["repondre"],
    &["commenter"],
    &["responder"],
    &["comentar"],
];

const PUBLISHES: Phrases = &[
    &["publish"],
    &["post"],
    &["pubblica"],
    &["veroffentlichen"],
    &["publier"],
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
    Reply,
    Publish,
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
    let is_opening = words.len() <= MAX_HARMLESS_WORDS
        && starts_with(&words, HARMLESS_START)
        && !reaches_further(text);
    let is_known = is_whole(&words, HARMLESS_WHOLE) || is_opening;
    is_known && is_plain_text(text) && !is_risky_entry(text) && !is_secret_text(text)
}

fn is_plain_letter(letter: char) -> bool {
    letter.is_ascii_alphabetic() || matches!(letter, '\u{c0}'..='\u{24f}' | '\u{300}'..='\u{36f}')
}

fn is_plain_text(text: &str) -> bool {
    text.chars().all(|letter| {
        is_plain_letter(letter)
            || letter.is_whitespace()
            || matches!(letter, '.' | '\u{2026}' | '-' | '\'' | '\u{2019}')
    })
}

pub(super) fn reaches_further(text: &str) -> bool {
    has_word(&tokens(text), REACHES_FURTHER)
}

pub(super) fn is_title(text: &str) -> bool {
    is_whole(&tokens(text), TITLES)
}

pub(super) fn says_people(text: &str) -> bool {
    has_word(&tokens(text), PEOPLE) || reaches_further(text)
}

pub(super) fn leaves_an_editor(text: &str) -> bool {
    is_whole(&tokens(text), LEAVES_EDITOR)
}

pub(super) fn sends_a_text(text: &str) -> bool {
    let words = tokens(text);
    [SAVES, SENDS, REPLIES, PUBLISHES, SUBMITS]
        .iter()
        .any(|table| has_word(&words, table))
}

pub(super) fn save_kind_of(text: &str) -> Option<SaveKind> {
    let words = tokens(text);
    [
        (SAVES, SaveKind::Save),
        (SENDS, SaveKind::Send),
        (REPLIES, SaveKind::Reply),
        (PUBLISHES, SaveKind::Publish),
    ]
    .into_iter()
    .find(|(table, _)| is_whole(&words, table))
    .map(|(_, kind)| kind)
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
            "Show on public profile",
            "Show to everyone",
            "Expand access to all",
            "Edit access",
            "Edit and apply",
            "Edit and commit",
            "Mostra a tutti",
            "Afficher publiquement",
            "Show ad for $5",
            "Expand storage, $5 a month",
            "Edit 2 seats",
            "Edit the whole team page",
            "Edit \u{524a}\u{9664}",
            "Edit d\u{435}lete",
            "Edit del\u{200b}ete",
            "Edit\u{202e}",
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
        for (name, kind) in [
            ("Send", SaveKind::Send),
            ("Invia", SaveKind::Send),
            ("Comment", SaveKind::Reply),
            ("Reply", SaveKind::Reply),
            ("Post comment", SaveKind::Reply),
            ("Post", SaveKind::Publish),
            ("Publish", SaveKind::Publish),
            ("Pubblica", SaveKind::Publish),
        ] {
            assert_eq!(save_kind_of(name), Some(kind), "{name}");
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
