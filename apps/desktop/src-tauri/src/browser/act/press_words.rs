use super::words::{is_risky_entry, is_secret_text, tokens};

const MAX_HARMLESS_WORDS: usize = 5;

pub(super) type Phrases = &'static [&'static [&'static str]];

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
    &["show", "more"],
    &["show", "less"],
    &["show", "details"],
    &["mostra", "altro"],
    &["mostra", "di", "piu"],
    &["mostra", "meno"],
    &["mostra", "tutto"],
    &["mostra", "dettagli"],
    &["mehr", "anzeigen"],
    &["weniger", "anzeigen"],
    &["alle", "anzeigen"],
    &["details", "anzeigen"],
    &["afficher", "plus"],
    &["afficher", "moins"],
    &["afficher", "tout"],
    &["afficher", "les", "details"],
    &["mostrar", "mas"],
    &["mostrar", "menos"],
    &["mostrar", "todo"],
    &["mostrar", "detalles"],
    &["mostrar", "mais"],
    &["mostrar", "tudo"],
    &["mostrar", "detalhes"],
    &["expand", "all"],
];

const HARMLESS_START: Phrases = &[
    &["edit"],
    &["expand"],
    &["modifica"],
    &["espandi"],
    &["bearbeiten"],
    &["aufklappen"],
    &["modifier"],
    &["developper"],
    &["editar"],
    &["expandir"],
];

const OPENS_TO_ALL: Phrases = &[
    &["public"],
    &["publicly"],
    &["everyone"],
    &["anyone"],
    &["everybody"],
    &["pubblico"],
    &["pubblicamente"],
    &["chiunque"],
    &["offentlich"],
    &["jeder"],
    &["publique"],
    &["publiquement"],
    &["publico"],
    &["publicamente"],
    &["a", "tutti"],
    &["tout", "le", "monde"],
    &["a", "todos"],
    &["fur", "alle"],
    &["para", "todos"],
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
    &["pubblica"],
    &["tutti"],
    &["accesso"],
    &["permessi"],
    &["membri"],
    &["applica"],
    &["alle"],
    &["allen"],
    &["zugriff"],
    &["berechtigungen"],
    &["mitglieder"],
    &["anwenden"],
    &["tous"],
    &["acces"],
    &["autorisations"],
    &["membres"],
    &["appliquer"],
    &["todos"],
    &["acceso"],
    &["permisos"],
    &["miembros"],
    &["aplicar"],
    &["acesso"],
    &["permissoes"],
    &["membros"],
];

const CANCELS: Phrases = &[
    &["cancel"],
    &["annulla"],
    &["abbrechen"],
    &["annuler"],
    &["cancelar"],
];

const CLOSES: Phrases = &[
    &["close"],
    &["chiudi"],
    &["schliessen"],
    &["fermer"],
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

const COMMITS: Phrases = &[
    &["merge"],
    &["unisci"],
    &["zusammenfuhren"],
    &["fusionner"],
    &["fusionar"],
    &["mesclar"],
    &["subscribe"],
    &["abbonati"],
    &["iscriviti"],
    &["abonnieren"],
    &["abonner"],
    &["suscribirse"],
    &["subscrever"],
    &["assinar"],
    &["checkout"],
    &["check", "out"],
    &["deploy"],
    &["order", "now"],
];

const LISTS_OF_MERGES: Phrases = &[&["merge", "request"], &["merge", "requests"]];

const SIGNS_IN: Phrases = &[
    &["sign", "in"],
    &["signin"],
    &["log", "in"],
    &["login"],
    &["log", "on"],
    &["sign", "up"],
    &["signup"],
    &["accedi"],
    &["anmelden"],
    &["einloggen"],
    &["connexion"],
    &["connecter"],
    &["iniciar", "sesion"],
    &["iniciar", "sessao"],
    &["entrar"],
];

const ALSO_NOUNS: [&str; 5] = ["post", "comment", "update", "reply", "merge"];

pub(super) fn is_whole(tokens: &[String], table: Phrases) -> bool {
    table.iter().any(|phrase| tokens == *phrase)
}

pub(super) fn starts_with(tokens: &[String], table: Phrases) -> bool {
    table.iter().any(|phrase| {
        tokens.len() >= phrase.len() && tokens.iter().zip(phrase.iter()).all(|(a, b)| a == b)
    })
}

pub(super) fn ends_with(tokens: &[String], table: Phrases) -> bool {
    table.iter().any(|phrase| {
        tokens.len() >= phrase.len() && tokens[tokens.len() - phrase.len()..] == **phrase
    })
}

pub(super) fn has_phrase(tokens: &[String], table: Phrases) -> bool {
    table
        .iter()
        .any(|phrase| tokens.windows(phrase.len()).any(|window| window == *phrase))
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

fn is_latin(letter: char) -> bool {
    letter.is_ascii_alphabetic()
        || matches!(letter, '\u{aa}'..='\u{24f}' | '\u{300}'..='\u{36f}' | '\u{1e00}'..='\u{1eff}')
}

fn is_hidden_mark(letter: char) -> bool {
    matches!(
        letter,
        '\u{ad}' | '\u{200b}'..='\u{200f}' | '\u{202a}'..='\u{202e}' | '\u{2060}'..='\u{206f}' | '\u{feff}'
    )
}

pub(super) fn has_unread_letters(text: &str) -> bool {
    let is_foreign = text
        .chars()
        .any(|letter| letter.is_alphabetic() && !is_latin(letter));
    let has_marked_word = text
        .chars()
        .zip(text.chars().skip(1))
        .any(|(before, letter)| before.is_alphabetic() && is_hidden_mark(letter));
    is_foreign || has_marked_word
}

pub(super) fn opens_to_all(text: &str) -> bool {
    has_phrase(&tokens(text), OPENS_TO_ALL)
}

fn reaches_further(text: &str) -> bool {
    has_phrase(&tokens(text), REACHES_FURTHER) || opens_to_all(text)
}

pub(super) fn cancels(text: &str) -> bool {
    is_whole(&tokens(text), CANCELS)
}

pub(super) fn closes(text: &str) -> bool {
    is_whole(&tokens(text), CLOSES)
}

const SENDERS: [Phrases; 5] = [SAVES, SENDS, REPLIES, PUBLISHES, SUBMITS];

pub(super) fn sends_a_text(text: &str) -> bool {
    let words = tokens(text);
    SENDERS.iter().any(|table| has_phrase(&words, table))
}

pub(super) fn acts_by_name(text: &str) -> bool {
    let words = tokens(text);
    if has_phrase(&words, SIGNS_IN) {
        return true;
    }
    if starts_with(&words, LISTS_OF_MERGES) {
        return false;
    }
    let is_noun_last = words
        .last()
        .is_some_and(|word| words.len() > 1 && ALSO_NOUNS.contains(&word.as_str()));
    SENDERS
        .iter()
        .chain(&[COMMITS])
        .any(|table| starts_with(&words, table) || (!is_noun_last && ends_with(&words, table)))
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
            "Mostra di pi\u{f9}",
            "Alle anzeigen",
            "Editar descripción",
            "Mostrar m\u{e1}s",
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
            "Show",
            "Show on website",
            "Show in store",
            "Show to customers",
            "Mostra sul sito",
            "Mostrar en tienda",
            "Afficher aux clients",
            "Expand access to all",
            "Edit access",
            "Edit and apply",
            "Edit and commit",
            "Mostra a tutti",
            "Afficher publiquement",
            "Show ad for $5",
            "Expand storage, $5 a month",
            "Edit 2 seats",
            "Edit the whole team page and more",
            "Edit \u{524a}\u{9664}",
            "Edit d\u{435}lete",
            "Edit del\u{200b}ete",
            "Edit\u{202e}",
        ] {
            assert!(!is_harmless_name(name), "{name}");
        }
    }

    #[test]
    fn knows_letters_it_has_no_words_for() {
        for text in [
            "\u{524a}\u{9664}",
            "\u{423}\u{434}\u{430}\u{43b}\u{438}\u{442}\u{44c}",
            "D\u{435}lete",
            "Del\u{200b}ete",
            "\u{ff24}elete",
        ] {
            assert!(has_unread_letters(text), "{text}");
        }
        for text in [
            "",
            "Delete",
            "L\u{f6}schen",
            "42 \u{2192}",
            "\u{1f469}\u{200d}\u{1f4bb} Team",
        ] {
            assert!(!has_unread_letters(text), "{text}");
        }
    }

    #[test]
    fn cancel_and_close_count_only_as_the_whole_name() {
        assert!(cancels("Cancel"));
        assert!(closes("Schlie\u{df}en"));
        for name in ["Cancel order", "Close pull request", "Cancel subscription"] {
            assert!(!cancels(name) && !closes(name), "{name}");
        }
    }

    #[test]
    fn knows_a_name_that_acts_from_a_name_that_leads_somewhere() {
        for name in [
            "Save",
            "Save this item to my list",
            "Post",
            "Post a comment",
            "Submit",
            "Update",
            "Merge",
            "Review and submit",
            "\u{c4}nderungen speichern",
            "Sign in with SSO",
            "Accedi",
            "Iniciar sesi\u{f3}n",
            "Subscribe",
        ] {
            assert!(acts_by_name(name), "{name}");
        }
        for name in [
            "",
            "Reports",
            "Orders",
            "Members",
            "Comments",
            "Merge requests",
            "Latest post",
            "How to save money at home",
            "Last update",
        ] {
            assert!(!acts_by_name(name), "{name}");
        }
    }

    #[test]
    fn hears_that_a_dialog_has_a_button_that_sends_its_text() {
        assert!(sends_a_text("Save as draft"));
        assert!(sends_a_text("Submit"));
        assert!(sends_a_text("Mettre \u{e0} jour"));
        assert!(!sends_a_text("Close"));
        assert!(!sends_a_text("Bold"));
    }
}
