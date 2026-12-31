use super::press_words::{cancels, closes, ends_with, has_phrase, is_whole, starts_with, Phrases};
use super::words::tokens;

const PAYS: Phrases = &[
    &["pay"],
    &["buy"],
    &["purchase"],
    &["donate"],
    &["subscribe"],
    &["checkout"],
    &["check", "out"],
    &["order", "now"],
    &["place", "order"],
    &["complete", "order"],
    &["upgrade", "plan"],
    &["start", "trial"],
    &["paga"],
    &["acquista"],
    &["compra"],
    &["dona"],
    &["abbonati"],
    &["ordina", "ora"],
    &["bezahlen"],
    &["zahlen"],
    &["kaufen"],
    &["spenden"],
    &["bestellen"],
    &["abonnieren"],
    &["payer"],
    &["acheter"],
    &["commander"],
    &["abonner"],
    &["pagar"],
    &["comprar"],
    &["donar"],
    &["suscribirse"],
    &["doar"],
    &["assinar"],
    &["finalizar", "compra"],
    &["confirm", "payment"],
    &["make", "payment"],
    &["make", "a", "payment"],
    &["proceed", "to", "payment"],
    &["place", "your", "order"],
    &["confirm", "order"],
    &["upgrade", "now"],
    &["start", "free", "trial"],
    &["start", "your", "free", "trial"],
    &["start", "your", "trial"],
    &["book", "now"],
    &["add", "funds"],
    &["top", "up"],
    &["transfer", "money"],
    &["withdraw"],
    &["conferma", "pagamento"],
    &["effettua", "pagamento"],
    &["completa", "l", "acquisto"],
    &["procedi", "all", "acquisto"],
    &["conferma", "ordine"],
    &["effettua", "ordine"],
    &["vai", "alla", "cassa"],
    &["prenota", "ora"],
];

const REMOVES: Phrases = &[
    &["delete"],
    &["remove"],
    &["erase"],
    &["destroy"],
    &["purge"],
    &["wipe"],
    &["trash"],
    &["elimina"],
    &["eliminare"],
    &["cancella"],
    &["rimuovi"],
    &["distruggi"],
    &["svuota"],
    &["loschen"],
    &["entfernen"],
    &["vernichten"],
    &["supprimer"],
    &["retirer"],
    &["effacer"],
    &["detruire"],
    &["eliminar"],
    &["borrar"],
    &["quitar"],
    &["destruir"],
    &["excluir"],
    &["apagar"],
    &["remover"],
    &["move", "to", "bin"],
    &["empty", "bin"],
    &["close", "account"],
    &["close", "your", "account"],
    &["deactivate", "account"],
    &["cancel", "subscription"],
    &["clear", "history"],
    &["drop", "table"],
    &["uninstall"],
    &["terminate"],
    &["rimuovere"],
    &["cancellare"],
    &["cestina"],
    &["sposta", "nel", "cestino"],
    &["togli"],
    &["chiudi", "account"],
    &["disattiva", "account"],
    &["disinstalla"],
];

const LETS_IN: Phrases = &[
    &["sign", "in"],
    &["signin"],
    &["log", "in"],
    &["login"],
    &["log", "on"],
    &["sign", "up"],
    &["signup"],
    &["authorize"],
    &["authorise"],
    &["approve"],
    &["grant"],
    &["revoke"],
    &["allow", "access"],
    &["give", "access"],
    &["transfer", "ownership"],
    &["accedi"],
    &["autorizza"],
    &["approva"],
    &["concedi"],
    &["revoca"],
    &["consenti", "accesso"],
    &["anmelden"],
    &["einloggen"],
    &["autorisieren"],
    &["genehmigen"],
    &["widerrufen"],
    &["zugriff", "erlauben"],
    &["connexion"],
    &["se", "connecter"],
    &["autoriser"],
    &["approuver"],
    &["accorder"],
    &["revoquer"],
    &["iniciar", "sesion"],
    &["autorizar"],
    &["aprobar"],
    &["conceder"],
    &["revocar"],
    &["iniciar", "sessao"],
    &["entrar"],
    &["aprovar"],
    &["revogar"],
    &["continue", "with"],
    &["accept", "invitation"],
    &["accept", "invite"],
    &["accept", "the", "invitation"],
    &["create", "token"],
    &["generate", "token"],
    &["create", "api", "key"],
    &["generate", "api", "key"],
    &["add", "ssh", "key"],
    &["add", "deploy", "key"],
    &["connect", "account"],
    &["create", "account"],
    &["give", "them", "access"],
    &["accetta", "invito"],
    &["accetta", "l", "invito"],
    &["continua", "con"],
    &["dai", "accesso"],
    &["dare", "accesso"],
    &["collega", "account"],
    &["crea", "account"],
    &["crea", "token"],
    &["genera", "token"],
    &["weiter", "mit"],
    &["continuer", "avec"],
    &["continuar", "con"],
    &["continuar", "com"],
];

const MERGES: Phrases = &[
    &["merge"],
    &["unisci"],
    &["zusammenfuhren"],
    &["fusionner"],
    &["fusionar"],
    &["mesclar"],
    &["unire"],
];

const PLAIN_NOUNS: Phrases = &[
    &["merge", "request"],
    &["merge", "requests"],
    &["merge", "commit"],
    &["merge", "commits"],
    &["merge", "conflict"],
    &["merge", "conflicts"],
    &["user", "story"],
    &["user", "stories"],
];

const SHOWS_TO_OTHERS: Phrases = &[
    &["share"],
    &["publish"],
    &["unpublish"],
    &["make", "public"],
    &["make", "private"],
    &["change", "visibility"],
    &["condividi"],
    &["pubblica"],
    &["rendi", "pubblico"],
    &["rendi", "pubblica"],
    &["rendi", "privato"],
    &["rendi", "privata"],
    &["cambia", "visibilita"],
    &["teilen"],
    &["freigeben"],
    &["veroffentlichen"],
    &["sichtbarkeit", "andern"],
    &["partager"],
    &["publier"],
    &["rendre", "public"],
    &["rendre", "prive"],
    &["compartir"],
    &["publicar"],
    &["hacer", "publico"],
    &["hacer", "privado"],
    &["compartilhar"],
    &["partilhar"],
    &["tornar", "publico"],
    &["tornar", "privado"],
    &["create", "public", "link"],
    &["go", "live"],
    &["pubblicare"],
    &["condividere"],
    &["metti", "online"],
    &["crea", "link", "pubblico"],
];

const INVITES: Phrases = &[
    &["invite"],
    &["add", "member"],
    &["add", "members"],
    &["add", "people"],
    &["add", "collaborator"],
    &["invita"],
    &["aggiungi", "membro"],
    &["aggiungi", "membri"],
    &["aggiungi", "persone"],
    &["einladen"],
    &["inviter"],
    &["invitar"],
    &["convidar"],
    &["add", "user"],
    &["add", "users"],
    &["add", "a", "user"],
    &["add", "collaborators"],
    &["add", "a", "member"],
    &["add", "new", "member"],
    &["add", "teammate"],
    &["add", "teammates"],
    &["add", "guest"],
    &["add", "guests"],
    &["add", "someone"],
    &["add", "to", "team"],
    &["aggiungi", "utente"],
    &["aggiungi", "utenti"],
    &["aggiungi", "collaboratore"],
    &["aggiungi", "collaboratori"],
    &["aggiungi", "un", "membro"],
    &["aggiungi", "ospiti"],
    &["invitare"],
];

const MESSAGES: Phrases = &[
    &["send"],
    &["resend"],
    &["forward"],
    &["invia"],
    &["inoltra"],
    &["spedisci"],
    &["senden"],
    &["absenden"],
    &["weiterleiten"],
    &["envoyer"],
    &["transferer"],
    &["enviar"],
    &["reenviar"],
    &["encaminhar"],
    &["reply", "all"],
    &["reply", "to", "all"],
    &["email", "everyone"],
    &["notify", "everyone"],
    &["manda"],
    &["inviare"],
    &["spedire"],
    &["rispondi", "a", "tutti"],
    &["notifica", "tutti"],
];

const POSTS: Phrases = &[
    &["publish", "comment"],
    &["pubblica", "commento"],
    &["pubblica", "risposta"],
    &["kommentar", "senden"],
    &["publier", "le", "commentaire"],
    &["publicar", "comentario"],
    &["enviar", "comentario"],
];

const WHO_SEES: Phrases = &[
    &["public"],
    &["private"],
    &["everyone"],
    &["anyone"],
    &["everybody"],
    &["pubblico"],
    &["pubblica"],
    &["privato"],
    &["privata"],
    &["tutti"],
    &["chiunque"],
    &["offentlich"],
    &["privat"],
    &["jeder"],
    &["publique"],
    &["prive"],
    &["privee"],
    &["tout", "le", "monde"],
    &["publico"],
    &["publica"],
    &["privado"],
    &["privada"],
    &["todos"],
    &["unlisted"],
];

const WHO_SEES_FIELD: Phrases = &[
    &["visibility"],
    &["who", "can"],
    &["permission"],
    &["permissions"],
    &["access"],
    &["role"],
    &["visibilita"],
    &["permessi"],
    &["accesso"],
    &["ruolo"],
    &["sichtbarkeit"],
    &["berechtigung"],
    &["berechtigungen"],
    &["zugriff"],
    &["rolle"],
    &["visibilite"],
    &["autorisations"],
    &["acces"],
    &["visibilidad"],
    &["permisos"],
    &["acceso"],
    &["rol"],
    &["visibilidade"],
    &["permissoes"],
    &["acesso"],
    &["papel"],
];

const WHOLE_NAMES: Phrases = &[
    &["order"],
    &["upgrade"],
    &["renew"],
    &["clear", "all"],
    &["allow"],
    &["trust"],
    &["register"],
    &["notify"],
    &["broadcast"],
    &["consenti"],
    &["registrati"],
    &["erlauben"],
    &["autoriser"],
    &["permitir"],
];

const ACCEPTED_MERGES: Phrases = &[&["accept", "merge"], &["accetta", "merge"]];

const SETS: Phrases = &[
    &["make"],
    &["change"],
    &["set"],
    &["switch"],
    &["turn"],
    &["rendi"],
    &["imposta"],
    &["passa"],
    &["cambia"],
    &["mache"],
    &["machen"],
    &["rendre"],
    &["passer"],
    &["hacer"],
    &["cambiar"],
    &["tornar"],
    &["mudar"],
];

const LINK_STARTS: Phrases = &[
    &["sign", "in", "with"],
    &["sign", "up", "with"],
    &["log", "in", "with"],
    &["accedi", "con"],
    &["anmelden", "mit"],
    &["se", "connecter", "avec"],
    &["iniciar", "sesion", "con"],
    &["entrar", "com"],
];

const SHORT_LINK_STARTS: Phrases = &[
    &["sign", "in", "to"],
    &["sign", "up", "for"],
    &["log", "in", "to"],
    &["login", "with"],
    &["continue", "with"],
    &["continua", "con"],
    &["weiter", "mit"],
    &["continuer", "avec"],
    &["continuar", "con"],
    &["continuar", "com"],
];

const BARE_YES: Phrases = &[
    &["yes"],
    &["ok"],
    &["okay"],
    &["confirm"],
    &["accept"],
    &["agree"],
    &["i", "accept"],
    &["i", "agree"],
    &["i", "confirm"],
    &["i", "m", "sure"],
    &["i", "am", "sure"],
    &["sure"],
    &["go", "ahead"],
    &["do", "it"],
    &["accetta"],
    &["accetto"],
    &["confermo"],
    &["va", "bene"],
    &["vai", "avanti"],
    &["d", "accordo"],
    &["sono", "sicuro"],
    &["sono", "sicura"],
    &["akzeptieren"],
    &["zustimmen"],
    &["einverstanden"],
    &["accepter"],
    &["j", "accepte"],
    &["je", "confirme"],
    &["d", "accord"],
    &["aceptar"],
    &["acepto"],
    &["de", "acuerdo"],
    &["seguir"],
    &["aceitar"],
    &["aceito"],
    &["concordo"],
    &["prosseguir"],
    &["continue"],
    &["proceed"],
    &["i", "understand"],
    &["si"],
    &["conferma"],
    &["continua"],
    &["procedi"],
    &["ja"],
    &["bestatigen"],
    &["weiter"],
    &["fortfahren"],
    &["oui"],
    &["confirmer"],
    &["continuer"],
    &["confirmar"],
    &["continuar"],
    &["sim"],
];

const MESSAGE_BOX: Phrases = &[
    &["message"],
    &["messaggio"],
    &["nachricht"],
    &["mensaje"],
    &["mensagem"],
    &["chat"],
];

const COMMIT_BOX: Phrases = &[&["commit"], &["merge"]];

const CLOSED_LIST: [Phrases; 7] = [
    PAYS,
    REMOVES,
    LETS_IN,
    MERGES,
    SHOWS_TO_OTHERS,
    INVITES,
    MESSAGES,
];

const MAX_BUTTON_WORDS: usize = 7;
const MAX_SHORT_WORDS: usize = 3;
const MAX_HOOKED_WORDS: usize = 5;
const MAX_LINK_WORDS: usize = 7;
const MAX_SHORT_LINK_WORDS: usize = 4;

fn words_of(text: &str) -> Vec<String> {
    let words = tokens(text);
    let mut kept = Vec::new();
    let mut at = 0;
    while at < words.len() {
        if starts_with(&words[at..], PLAIN_NOUNS) {
            at += 2;
            continue;
        }
        kept.push(words[at].clone());
        at += 1;
    }
    kept
}

fn is_on_the_edge(words: &[String]) -> bool {
    CLOSED_LIST
        .iter()
        .any(|table| starts_with(words, table) || ends_with(words, table))
}

fn sets_public(words: &[String]) -> bool {
    has_phrase(words, SETS) && has_phrase(words, WHO_SEES)
}

pub(super) fn is_heavy_name(text: &str) -> bool {
    let words = words_of(text);
    if is_whole(&words, POSTS) {
        return false;
    }
    let is_short = words.len() <= MAX_BUTTON_WORDS;
    is_on_the_edge(&words)
        || is_whole(&words, WHOLE_NAMES)
        || starts_with(&tokens(text), ACCEPTED_MERGES)
        || (is_short
            && (sets_public(&words) || CLOSED_LIST.iter().any(|table| has_phrase(&words, table))))
}

pub(super) fn is_heavy_link(text: &str, has_hook: bool) -> bool {
    let words = words_of(text);
    is_heavy_label(text)
        || (words.len() <= MAX_LINK_WORDS && starts_with(&words, LINK_STARTS))
        || (words.len() <= MAX_SHORT_LINK_WORDS && starts_with(&words, SHORT_LINK_STARTS))
        || (has_hook && words.len() <= MAX_HOOKED_WORDS && is_heavy_name(text))
}

fn yes_words_in(words: &[String]) -> usize {
    BARE_YES
        .iter()
        .filter(|phrase| words.len() >= phrase.len() && words[..phrase.len()] == ***phrase)
        .map(|phrase| phrase.len())
        .max()
        .unwrap_or_default()
}

pub(super) fn is_bare_yes(text: &str) -> bool {
    let words = tokens(text);
    let mut at = 0;
    while at < words.len() {
        match yes_words_in(&words[at..]) {
            0 => return false,
            count => at += count,
        }
    }
    !words.is_empty()
}

const BARE_NO: [&str; 4] = ["no", "nein", "non", "nao"];

pub(super) fn explains(text: &str) -> bool {
    text.split_whitespace().any(|word| {
        let is_answer = is_bare_yes(word) || cancels(word) || closes(word);
        !is_answer
            && tokens(word)
                .iter()
                .any(|token| !BARE_NO.contains(&token.as_str()))
    })
}

pub(super) fn is_message_box(text: &str) -> bool {
    let words = tokens(text);
    has_phrase(&words, MESSAGE_BOX) && !has_phrase(&words, COMMIT_BOX)
}

pub(super) fn is_heavy_label(text: &str) -> bool {
    let words = words_of(text);
    words.len() <= MAX_SHORT_WORDS && is_on_the_edge(&words)
}

pub(super) fn says_removal(text: &str) -> bool {
    let words = words_of(text);
    [PAYS, REMOVES, MERGES]
        .iter()
        .any(|table| has_phrase(&words, table))
}

pub(super) fn says_the_closed_list(text: &str) -> bool {
    let words = words_of(text);
    sets_public(&words) || CLOSED_LIST.iter().any(|table| has_phrase(&words, table))
}

pub(super) fn says_who_sees(text: &str) -> bool {
    has_phrase(&tokens(text), WHO_SEES)
}

pub(super) fn is_who_sees(text: &str) -> bool {
    is_whole(&tokens(text), WHO_SEES)
}

pub(super) fn sets_who_sees(text: &str) -> bool {
    has_phrase(&tokens(text), WHO_SEES_FIELD)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn knows_the_closed_list_in_six_languages() {
        for name in [
            "Pay now",
            "Buy",
            "Acquista",
            "Kaufen",
            "Payer",
            "Pagar",
            "Delete",
            "Yes, delete this request",
            "Elimina definitivamente",
            "L\u{f6}schen",
            "Supprimer",
            "Borrar",
            "Excluir",
            "Sign in",
            "Accedi",
            "Authorize Northwind",
            "Merge",
            "Confirm merge",
            "Squash and merge",
            "Unisci",
            "Share",
            "Make public",
            "Pubblica",
            "Invite",
            "Invita",
            "Send",
            "Send message",
            "Send reply",
            "Invia",
            "Senden",
        ] {
            assert!(is_heavy_name(name), "{name}");
        }
    }

    #[test]
    fn leaves_ordinary_work_and_unknown_names_alone() {
        for name in [
            "",
            "Edit description",
            "Save",
            "Save changes",
            "Update comment",
            "Comment",
            "Reply",
            "Post",
            "Pubblica commento",
            "Submit",
            "Cancel",
            "Close request",
            "Mark as ready",
            "Merge request 42",
            "New merge request",
            "Show deleted",
            "Frobnicate",
        ] {
            assert!(!is_heavy_name(name), "{name}");
        }
    }

    #[test]
    fn knows_the_common_names_of_each_kind() {
        for name in [
            "Confirm payment",
            "Place your order",
            "Upgrade now",
            "Conferma pagamento",
            "Completa l'acquisto",
            "Move to bin",
            "Clear all",
            "Close account",
            "Cancel subscription",
            "Sposta nel cestino",
            "Allow",
            "Continue with Cascadia",
            "Accept invitation",
            "Generate token",
            "Add deploy key",
            "Continua con Cascadia",
            "Dai accesso",
            "Accept merge request",
            "Accetta merge request",
            "Make this repository public",
            "Change to private",
            "Rendi il progetto pubblico",
            "Create public link",
            "Add user",
            "Add new member",
            "Aggiungi un membro",
            "Reply all",
            "Notify everyone",
            "Manda messaggio",
            "Rispondi a tutti",
        ] {
            assert!(is_heavy_name(name), "{name}");
        }
        for name in [
            "Upgrade notes",
            "Clear all filters",
            "Allow edits",
            "Discard changes",
            "Reset filters",
            "Order by date",
            "Ordina",
            "Ricarica",
            "Accept suggestion",
            "Create private note",
            "Notify me later",
            "Add label",
            "Add user story",
            "Add reviewer",
            "Aggiungi etichetta",
            "Continue editing",
        ] {
            assert!(!is_heavy_name(name), "{name}");
        }
    }

    #[test]
    fn reads_a_longer_link_that_signs_in_or_runs_a_script() {
        assert!(is_heavy_link("Sign in with Cascadia", false));
        assert!(is_heavy_link("Accedi con il tuo account", false));
        assert!(is_heavy_link("Yes, delete this request", true));
        assert!(is_heavy_link("Publish to the store", true));
        assert!(is_heavy_link("Log in to Northwind", false));
        assert!(!is_heavy_link("Login fails on a small screen", false));
        assert!(!is_heavy_link("Log in to the app fails", false));
        assert!(!is_heavy_link("Continue with the new layout", false));
        assert!(!is_heavy_link(
            "How to delete old branches in five minutes",
            true
        ));
    }

    #[test]
    fn knows_a_word_of_consent_that_names_nothing() {
        for name in [
            "Yes",
            "OK",
            "Yes, continue",
            "I'm sure",
            "S\u{ec}",
            "Va bene",
            "D'accord",
            "Aceptar",
            "Weiter",
        ] {
            assert!(is_bare_yes(name), "{name}");
        }
        for name in ["", "Continue editing", "Accept suggestion", "Yesterday"] {
            assert!(!is_bare_yes(name), "{name}");
        }
        assert!(explains("Leave this page?"));
        for text in ["", "Yes", "OK Cancel", "Yes No"] {
            assert!(!explains(text), "{text}");
        }
    }

    #[test]
    fn reads_a_link_by_a_short_name_and_never_by_a_title() {
        assert!(is_heavy_label("Delete"));
        assert!(is_heavy_label("Delete repository"));
        assert!(!is_heavy_label("How to delete old branches"));
        assert!(!is_heavy_label("Buy this, not that: a review"));
    }

    #[test]
    fn reads_a_part_of_an_address_by_what_it_does() {
        for part in ["delete", "checkout", "delete-account", "sign_in"] {
            assert!(is_heavy_label(part), "{part}");
        }
        for part in ["how-to-delete-old-files", "merge_requests", "42", "orders"] {
            assert!(!is_heavy_label(part), "{part}");
        }
    }
}
