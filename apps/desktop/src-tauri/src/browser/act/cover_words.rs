use super::press_words::{ends_with, has_phrase, is_whole, starts_with, Phrases};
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
];

const MERGES: Phrases = &[
    &["merge"],
    &["unisci"],
    &["zusammenfuhren"],
    &["fusionner"],
    &["fusionar"],
    &["mesclar"],
];

const MERGE_NOUNS: Phrases = &[
    &["merge", "request"],
    &["merge", "requests"],
    &["merge", "commit"],
    &["merge", "commits"],
    &["merge", "conflict"],
    &["merge", "conflicts"],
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
];

const POSTS: Phrases = &[
    &["send", "reply"],
    &["publish", "comment"],
    &["pubblica", "commento"],
    &["pubblica", "risposta"],
    &["kommentar", "senden"],
    &["publier", "le", "commentaire"],
    &["publicar", "comentario"],
    &["enviar", "comentario"],
    &["enviar", "respuesta"],
    &["enviar", "resposta"],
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

fn words_of(text: &str) -> Vec<String> {
    let words = tokens(text);
    let mut kept = Vec::new();
    let mut at = 0;
    while at < words.len() {
        if starts_with(&words[at..], MERGE_NOUNS) {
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

pub(super) fn is_heavy_name(text: &str) -> bool {
    let words = words_of(text);
    if is_whole(&words, POSTS) {
        return false;
    }
    let is_short = words.len() <= MAX_BUTTON_WORDS;
    is_on_the_edge(&words)
        || (is_short && CLOSED_LIST.iter().any(|table| has_phrase(&words, table)))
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
            "Send reply",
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
