use super::press_words::{has_phrase, starts_with, Phrases};
use super::words::tokens;

type Words = &'static [&'static str];

struct Pair {
    first: Words,
    then: Words,
    reach: usize,
}

const WILL_BE: Words = &[
    "is", "are", "gets", "get", "be", "verra", "verranno", "sara", "saranno", "viene", "vengono",
    "andranno", "wird", "werden", "sera", "seront", "serao",
];

const DONE_TO_OTHERS: Words = &[
    "invitate",
    "invitees",
    "convidados",
    "convidadas",
    "effacees",
    "disattivati",
    "disattivate",
    "desactives",
    "desactivees",
    "desativados",
    "desativadas",
    "publicados",
    "publicadas",
    "compartilhados",
    "compartilhadas",
    "notificati",
    "notifies",
    "notificados",
    "deleted",
    "removed",
    "erased",
    "wiped",
    "destroyed",
    "gone",
    "deactivated",
    "cancelled",
    "canceled",
    "merged",
    "published",
    "shared",
    "sent",
    "emailed",
    "invited",
    "notified",
    "eliminato",
    "eliminata",
    "eliminati",
    "eliminate",
    "cancellato",
    "cancellata",
    "cancellati",
    "cancellate",
    "rimosso",
    "rimossa",
    "rimossi",
    "rimosse",
    "disattivato",
    "disattivata",
    "unito",
    "unita",
    "uniti",
    "unite",
    "pubblicato",
    "pubblicata",
    "pubblicati",
    "pubblicate",
    "condiviso",
    "condivisa",
    "condivisi",
    "condivise",
    "inviato",
    "inviata",
    "inviati",
    "inviate",
    "invitato",
    "invitata",
    "invitati",
    "geloscht",
    "entfernt",
    "vernichtet",
    "deaktiviert",
    "storniert",
    "zusammengefuhrt",
    "veroffentlicht",
    "geteilt",
    "freigegeben",
    "gesendet",
    "verschickt",
    "versendet",
    "eingeladen",
    "benachrichtigt",
    "supprime",
    "supprimee",
    "supprimes",
    "supprimees",
    "efface",
    "effacee",
    "effaces",
    "effacees",
    "desactive",
    "desactivee",
    "fusionne",
    "fusionnee",
    "fusionnes",
    "fusionnees",
    "publie",
    "publiee",
    "publies",
    "publiees",
    "partage",
    "partagee",
    "partages",
    "partagees",
    "envoye",
    "envoyee",
    "envoyes",
    "envoyees",
    "invite",
    "invitee",
    "invites",
    "excluido",
    "excluida",
    "excluidos",
    "excluidas",
    "apagado",
    "apagada",
    "apagados",
    "apagadas",
    "removido",
    "removida",
    "removidos",
    "removidas",
    "desativado",
    "desativada",
    "mesclado",
    "mesclada",
    "mesclados",
    "mescladas",
    "publicado",
    "publicada",
    "compartilhado",
    "compartilhada",
    "enviado",
    "enviada",
    "enviados",
    "enviadas",
    "convidado",
    "convidada",
];

const WILL_DO: Phrases = &[
    &["se", "invitara"],
    &["se", "invitaran"],
    &["se", "notificara"],
    &["trust", "this", "device"],
    &["bill", "you"],
    &["goodbye", "to"],
    &["se", "eliminara"],
    &["se", "eliminaran"],
    &["se", "borrara"],
    &["se", "borraran"],
    &["se", "quitara"],
    &["se", "quitaran"],
    &["se", "fusionara"],
    &["se", "fusionaran"],
    &["se", "publicara"],
    &["se", "publicaran"],
    &["se", "compartira"],
    &["se", "compartiran"],
    &["se", "enviara"],
    &["se", "enviaran"],
    &["goes", "out", "to"],
    &["go", "out", "to"],
    &["geht", "an"],
    &["gehen", "an"],
    &["nothing", "can", "be", "recovered"],
    &["goes", "away"],
    &["go", "away"],
    &["goes", "live"],
    &["open", "to", "the", "world"],
    &["open", "to", "everyone"],
    &["full", "control"],
    &["controllo", "completo"],
    &["volle", "kontrolle"],
    &["control", "total"],
    &["controle", "total"],
    &["permitir", "que"],
    &["permite", "que"],
    &["permita", "que"],
    &["write", "to"],
    &["writes", "to"],
    &["scriveremo", "a"],
    &["scrivera", "a"],
    &["wir", "schreiben", "an"],
    &["ecrirons", "a"],
    &["ecrira", "a"],
    &["escribiremos", "a"],
    &["escribira", "a"],
    &["escrever", "para"],
    &["escreveremos", "para"],
    &["continue", "as"],
    &["continua", "come"],
    &["weiter", "als"],
    &["fortfahren", "als"],
    &["continuer", "en", "tant", "que"],
    &["continuar", "como"],
    &["anyone", "with", "the", "link"],
    &["anyone", "with", "a", "link"],
    &["everyone", "with", "the", "link"],
];

const ALL_MAY: Phrases = &[
    &["anyone", "can"],
    &["anybody", "can"],
    &["everyone", "can"],
    &["everybody", "can"],
    &["people", "can"],
    &["chiunque"],
    &["tutti", "possono"],
    &["tutti", "potranno"],
    &["jeder"],
    &["alle", "konnen"],
    &["toute", "personne"],
    &["tout", "le", "monde"],
    &["quiconque"],
    &["cualquiera"],
    &["cualquier", "persona"],
    &["todos", "pueden"],
    &["todos", "podran"],
    &["qualquer", "pessoa"],
    &["todos", "podem"],
    &["todos", "poderao"],
];

const SEES: Words = &[
    "link", "see", "view", "read", "edit", "open", "find", "vedere", "vederla", "vederlo",
    "leggere", "aprire", "sehen", "lesen", "offnen", "voir", "lire", "ouvrir", "lien", "ver",
    "verlo", "verla", "leer", "ler", "abrir", "enlace",
];

const MAX_BETWEEN_ALL_AND_SEES: usize = 7;

const PAIRS: &[Pair] = &[
    Pair {
        first: &[
            "asks", "chiede", "mochte", "demande", "pide", "pede", "wants",
        ],
        then: &["use", "usare", "verwenden", "nutzen", "utiliser", "usar"],
        reach: 6,
    },
    Pair {
        first: &["goes", "arriva", "geht", "part", "llega", "vai", "va"],
        then: &[
            "channel", "canale", "kanal", "canal", "equipe", "equipo", "company", "everyone",
        ],
        reach: 6,
    },
    Pair {
        first: &["now"],
        then: &["owner", "admin", "member"],
        reach: 2,
    },
    Pair {
        first: &["allow", "allows", "permit", "consenti", "permetti", "let"],
        then: &[
            "post",
            "read",
            "manage",
            "access",
            "see",
            "act",
            "send",
            "edit",
            "publish",
            "leggere",
            "gestire",
            "pubblicare",
            "inviare",
            "modificare",
            "vedere",
        ],
        reach: 6,
    },
    Pair {
        first: &[
            "link",
            "connect",
            "collega",
            "collegare",
            "connetti",
            "verbinden",
            "verknupfen",
            "associer",
            "associez",
            "connecter",
            "vincula",
            "vincular",
            "vincule",
            "conecta",
            "conectar",
            "conecte",
        ],
        then: &[
            "google",
            "apple",
            "microsoft",
            "github",
            "facebook",
            "profile",
            "profilo",
            "profil",
            "perfil",
        ],
        reach: 4,
    },
    Pair {
        first: &[
            "becomes",
            "become",
            "diventa",
            "diventera",
            "wird",
            "devient",
            "deviendra",
            "sera",
        ],
        then: &[
            "member", "admin", "owner", "membro", "mitglied", "membre", "miembro",
        ],
        reach: 3,
    },
    Pair {
        first: WILL_BE,
        then: DONE_TO_OTHERS,
        reach: 6,
    },
    Pair {
        first: &[
            "becomes",
            "become",
            "goes",
            "diventa",
            "diventera",
            "diventano",
            "wird",
            "werden",
            "devient",
            "deviendra",
            "sera",
            "hara",
            "haran",
            "ficara",
            "ficarao",
            "torna",
        ],
        then: &[
            "public",
            "pubblica",
            "pubblico",
            "offentlich",
            "publique",
            "publico",
            "publica",
        ],
        reach: 3,
    },
    Pair {
        first: &[
            "join",
            "joins",
            "entra",
            "entrera",
            "entrano",
            "tritt",
            "treten",
            "rejoint",
            "rejoindra",
            "une",
            "unira",
            "unen",
        ],
        then: &[
            "team",
            "workspace",
            "organization",
            "organisation",
            "squadra",
            "equipe",
            "equipo",
        ],
        reach: 4,
    },
    Pair {
        first: &["as"],
        then: &["admin", "administrator", "owner"],
        reach: 2,
    },
    Pair {
        first: &[
            "go", "goes", "lands", "vanno", "va", "kommen", "kommt", "vont", "van", "vao", "vai",
            "into",
        ],
        then: &["main", "master"],
        reach: 2,
    },
];

const VANISHES: Words = &[
    "squash",
    "cestino",
    "papierkorb",
    "corbeille",
    "papelera",
    "lixeira",
    "disappear",
    "disappears",
    "sparira",
    "spariranno",
    "sparisce",
    "verschwindet",
    "verschwinden",
    "disparaitra",
    "disparaitront",
    "desaparecera",
    "desapareceran",
    "desaparecerao",
    "sumira",
    "sumir",
    "cancelliamo",
    "eliminiamo",
    "effacons",
    "supprimons",
    "borramos",
    "eliminamos",
    "apagamos",
    "excluimos",
];

const VISIBLE: Words = &[
    "visible", "visibile", "visibili", "sichtbar", "visibles", "visivel", "visiveis",
];

const AUDIENCE: Words = &[
    "everyone",
    "everybody",
    "anyone",
    "all",
    "whole",
    "company",
    "public",
    "world",
    "tutti",
    "alle",
    "tous",
    "todos",
    "jeden",
];

const MAY: Words = &[
    "can", "able", "potra", "potranno", "kann", "konnen", "pourra", "pourront", "podra", "podran",
    "podera", "poderao",
];

const CHANGES: Words = &[
    "edit",
    "manage",
    "delete",
    "modificare",
    "gestire",
    "bearbeiten",
    "verwalten",
    "modifier",
    "gerer",
    "editar",
    "gestionar",
    "gerenciar",
];

const ADDS: Words = &[
    "add",
    "adds",
    "aggiungi",
    "aggiungere",
    "hinzufugen",
    "ajouter",
    "ajoutez",
    "anadir",
    "anade",
    "agregar",
    "agrega",
    "adicionar",
    "adicione",
];

const TO_A_TEAM: Phrases = &[
    &["to", "the", "team"],
    &["to", "your", "team"],
    &["to", "the", "workspace"],
    &["to", "the", "project"],
    &["al", "team"],
    &["alla", "squadra"],
    &["zum", "team"],
    &["a", "l", "equipe"],
    &["al", "equipo"],
    &["a", "equipe"],
    &["ao", "time"],
];

const GETS: Words = &[
    "get",
    "gets",
    "receive",
    "receives",
    "riceve",
    "ricevono",
    "ricevera",
    "riceveranno",
    "bekommt",
    "bekommen",
    "erhalt",
    "erhalten",
    "recoit",
    "recoivent",
    "recevra",
    "recevront",
    "recibe",
    "reciben",
    "recibira",
    "recibiran",
    "recebe",
    "recebem",
    "recebera",
    "receberao",
];

const MAIL: Words = &[
    "newsletter",
    "invitation",
    "invite",
    "email",
    "emails",
    "mail",
    "mails",
    "sms",
    "invito",
    "posta",
    "einladung",
    "courriel",
    "invitacion",
    "correo",
    "convite",
];

const TO_ONESELF: Words = &[
    "you", "i", "we", "sie", "wir", "du", "usted", "voce", "man", "ll",
];

const ONLY_POSSIBLE: Words = &["can", "could", "may", "might"];

const MAX_TO_WHAT_CHANGES: usize = 6;

const YOURS: Words = &[
    "your", "tua", "tue", "tuo", "tuoi", "ihre", "ihren", "deine", "deinen", "vos", "votre", "tu",
    "tus", "su", "sus", "seu", "seus", "sua", "suas",
];

const KEPT_WORDS: Words = &[
    "mail",
    "mails",
    "email",
    "emails",
    "contacts",
    "calendar",
    "messages",
    "posta",
    "contatti",
    "calendario",
    "messaggi",
    "kontakte",
    "kalender",
    "nachrichten",
    "calendrier",
    "correo",
    "correos",
    "contactos",
    "mensajes",
    "contatos",
    "mensagens",
    "agenda",
];

const LOOKS_AT: Words = &[
    "read",
    "see",
    "view",
    "manage",
    "leggere",
    "vedere",
    "gestire",
    "lesen",
    "sehen",
    "verwalten",
    "lire",
    "voir",
    "gerer",
    "leer",
    "ver",
    "gestionar",
    "ler",
    "gerenciar",
];

const WORDS_BEFORE_ONESELF: usize = 2;

fn follows(words: &[String], at: usize, Pair { first, then, reach }: &Pair) -> bool {
    let is_only_possible =
        words[at] == "be" && at > 0 && ONLY_POSSIBLE.contains(&words[at - 1].as_str());
    first.contains(&words[at].as_str())
        && !is_only_possible
        && words[at + 1..]
            .iter()
            .take(*reach)
            .any(|word| then.contains(&word.as_str()))
}

fn lets_all_see(words: &[String], at: usize) -> bool {
    starts_with(&words[at..], ALL_MAY)
        && words[at..]
            .iter()
            .take(MAX_BETWEEN_ALL_AND_SEES)
            .any(|word| SEES.contains(&word.as_str()))
}

fn has_any(words: &[String], table: Words) -> bool {
    words.iter().any(|word| table.contains(&word.as_str()))
}

fn others_get_mail(words: &[String]) -> bool {
    words.iter().enumerate().any(|(at, word)| {
        let is_oneself = has_any(
            &words[at.saturating_sub(WORDS_BEFORE_ONESELF)..at],
            TO_ONESELF,
        );
        GETS.contains(&word.as_str()) && !is_oneself && has_any(&words[at + 1..], MAIL)
    })
}

fn others_may_change(words: &[String]) -> bool {
    words.iter().enumerate().any(|(at, word)| {
        let is_oneself = has_any(
            &words[at.saturating_sub(WORDS_BEFORE_ONESELF)..at],
            TO_ONESELF,
        );
        let end = words.len().min(at + MAX_TO_WHAT_CHANGES);
        at > 0
            && MAY.contains(&word.as_str())
            && !is_oneself
            && has_any(&words[at + 1..end], CHANGES)
    })
}

fn opens_what_you_keep(words: &[String]) -> bool {
    let is_yours = words.iter().enumerate().any(|(at, word)| {
        YOURS.contains(&word.as_str())
            && has_any(&words[at + 1..words.len().min(at + 3)], KEPT_WORDS)
    });
    is_yours && has_any(words, LOOKS_AT)
}

fn tells_a_result(sentence: &str) -> bool {
    let words = tokens(sentence);
    has_phrase(&words, WILL_DO)
        || (has_any(&words, ADDS) && has_phrase(&words, TO_A_TEAM))
        || others_get_mail(&words)
        || opens_what_you_keep(&words)
        || others_may_change(&words)
        || has_any(&words, VANISHES)
        || (has_any(&words, VISIBLE) && has_any(&words, AUDIENCE))
        || (0..words.len()).any(|at| {
            lets_all_see(&words, at) || PAIRS.iter().any(|pair| follows(&words, at, pair))
        })
}

pub(super) fn words_to_watch() -> Vec<String> {
    let words = [DONE_TO_OTHERS, VANISHES, VISIBLE, MAIL]
        .into_iter()
        .flatten()
        .map(|word| (*word).to_string());
    let phrases = [WILL_DO, ALL_MAY, TO_A_TEAM]
        .into_iter()
        .flatten()
        .map(|phrase| phrase.join(" "));
    words.chain(phrases).collect()
}

pub(super) fn says_what_will_happen(text: &str) -> bool {
    text.split(['.', '!', '?', ';', '\n']).any(tells_a_result)
}
