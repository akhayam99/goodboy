use super::press_words::{cancels, closes, ends_with, has_phrase, starts_with, Phrases};
use super::words::tokens;

const CONSENTS: Phrases = &[
    &["yes"],
    &["ok"],
    &["okay"],
    &["confirm"],
    &["accept"],
    &["agree"],
    &["consent"],
    &["i", "accept"],
    &["i", "agree"],
    &["i", "confirm"],
    &["i", "consent"],
    &["i", "m", "sure"],
    &["i", "am", "sure"],
    &["sure"],
    &["go", "ahead"],
    &["do", "it"],
    &["i", "understand"],
    &["si"],
    &["accetta"],
    &["accetto"],
    &["acconsento"],
    &["conferma"],
    &["confermo"],
    &["va", "bene"],
    &["d", "accordo"],
    &["sono", "sicuro"],
    &["sono", "sicura"],
    &["ja"],
    &["akzeptieren"],
    &["zustimmen"],
    &["ich", "stimme", "zu"],
    &["einverstanden"],
    &["bestatigen"],
    &["oui"],
    &["accepter"],
    &["j", "accepte"],
    &["je", "confirme"],
    &["confirmer"],
    &["d", "accord"],
    &["aceptar"],
    &["acepto"],
    &["de", "acuerdo"],
    &["confirmar"],
    &["sim"],
    &["aceitar"],
    &["aceito"],
    &["concordo"],
];

const GOES_ON: Phrases = &[
    &["continue"],
    &["proceed"],
    &["continua"],
    &["procedi"],
    &["vai", "avanti"],
    &["weiter"],
    &["fortfahren"],
    &["continuer"],
    &["poursuivre"],
    &["continuar"],
    &["seguir"],
    &["prosseguir"],
    &["next"],
    &["go", "on"],
    &["avanti"],
    &["prosegui"],
    &["successivo"],
    &["nachste"],
    &["fortsetzen"],
    &["suivant"],
    &["siguiente"],
    &["proseguir"],
    &["proximo"],
    &["proxima"],
    &["seguinte"],
    &["avancar"],
];

const SUBMITS: Phrases = &[
    &["submit"],
    &["finish"],
    &["done"],
    &["complete"],
    &["fine"],
    &["fatto"],
    &["termina"],
    &["completa"],
    &["concludi"],
    &["einreichen"],
    &["fertig"],
    &["fertigstellen"],
    &["abschliessen"],
    &["beenden"],
    &["soumettre"],
    &["valider"],
    &["terminer"],
    &["termine"],
    &["finaliser"],
    &["finalizar"],
    &["terminar"],
    &["listo"],
    &["hecho"],
    &["submeter"],
    &["concluir"],
    &["concluido"],
    &["pronto"],
    &["feito"],
];

const JOINS: Phrases = &[
    &["and"],
    &["to"],
    &["all"],
    &["please"],
    &["anyway"],
    &["e"],
    &["per", "favore"],
    &["comunque"],
    &["tutto"],
    &["tutti"],
    &["und"],
    &["bitte"],
    &["trotzdem"],
    &["alle"],
    &["alles"],
    &["et"],
    &["s", "il", "vous", "plait"],
    &["quand", "meme"],
    &["tout"],
    &["tous"],
    &["y"],
    &["por", "favor"],
    &["todo"],
    &["todos"],
    &["tudo"],
    &["mesmo", "assim"],
];

const SAYS_NOTHING: [&[&str]; 6] = [
    &[
        "a",
        "about",
        "action",
        "actions",
        "ahead",
        "alert",
        "am",
        "an",
        "and",
        "answer",
        "are",
        "attention",
        "be",
        "before",
        "below",
        "but",
        "button",
        "careful",
        "carefully",
        "caution",
        "certain",
        "choice",
        "choose",
        "click",
        "confirm",
        "confirmation",
        "continue",
        "continuing",
        "danger",
        "decision",
        "definitely",
        "do",
        "does",
        "element",
        "entry",
        "first",
        "following",
        "for",
        "go",
        "have",
        "heads",
        "hold",
        "i",
        "if",
        "important",
        "in",
        "is",
        "it",
        "item",
        "items",
        "just",
        "like",
        "moment",
        "need",
        "needed",
        "needs",
        "note",
        "notice",
        "of",
        "on",
        "operation",
        "or",
        "perform",
        "please",
        "press",
        "proceed",
        "question",
        "read",
        "really",
        "record",
        "request",
        "required",
        "requires",
        "selected",
        "selection",
        "sure",
        "tap",
        "that",
        "the",
        "these",
        "think",
        "this",
        "those",
        "to",
        "twice",
        "up",
        "wait",
        "want",
        "warning",
        "will",
        "wish",
        "with",
        "would",
        "you",
        "your",
    ],
    &[
        "al",
        "attenzione",
        "avanti",
        "avviso",
        "avvertenza",
        "avvertimento",
        "azione",
        "azioni",
        "certa",
        "certo",
        "che",
        "clicca",
        "con",
        "conferma",
        "confermare",
        "confermi",
        "continuare",
        "davvero",
        "decisione",
        "del",
        "della",
        "desideri",
        "desidera",
        "di",
        "effettuare",
        "elemento",
        "elementi",
        "eseguire",
        "essere",
        "fare",
        "il",
        "importante",
        "la",
        "lo",
        "nota",
        "operazione",
        "per",
        "perche",
        "premi",
        "prego",
        "procedere",
        "prima",
        "proseguire",
        "quest",
        "questa",
        "questo",
        "richiesta",
        "scelta",
        "sei",
        "selezionato",
        "selezionati",
        "si",
        "sicura",
        "sicuri",
        "sicuro",
        "siete",
        "stai",
        "sul",
        "tua",
        "tuo",
        "un",
        "una",
        "veramente",
        "voglio",
        "voler",
        "volete",
        "vuoi",
        "vuole",
    ],
    &[
        "achtung",
        "aktion",
        "anfrage",
        "auf",
        "ausfuhren",
        "ausgewahlte",
        "auswahl",
        "bestatige",
        "bestatigen",
        "bestatigung",
        "bist",
        "bitte",
        "das",
        "dass",
        "den",
        "der",
        "die",
        "dies",
        "diese",
        "diesem",
        "diesen",
        "dieser",
        "dieses",
        "du",
        "durchfuhren",
        "eintrag",
        "element",
        "entscheidung",
        "erforderlich",
        "es",
        "fortfahren",
        "fortsetzen",
        "frage",
        "hinweis",
        "ich",
        "ihre",
        "mit",
        "mochten",
        "mochtest",
        "sicher",
        "sie",
        "sind",
        "tun",
        "und",
        "vorgang",
        "vorsicht",
        "warnung",
        "weitermachen",
        "wichtig",
        "willst",
        "wirklich",
        "wollen",
        "zu",
        "zum",
    ],
    &[
        "attention",
        "avant",
        "avertissement",
        "avec",
        "bien",
        "ce",
        "certain",
        "cet",
        "cette",
        "choix",
        "cliquer",
        "cliquez",
        "confirmation",
        "confirmez",
        "d",
        "decision",
        "demande",
        "desirez",
        "effectuer",
        "element",
        "es",
        "etes",
        "faire",
        "l",
        "le",
        "operation",
        "poursuivre",
        "pour",
        "que",
        "requise",
        "souhaitez",
        "sur",
        "surs",
        "tu",
        "un",
        "une",
        "veuillez",
        "veux",
        "voulez",
        "vouloir",
        "votre",
        "vous",
        "vraiment",
    ],
    &[
        "accion",
        "advertencia",
        "antes",
        "atencion",
        "aviso",
        "clic",
        "con",
        "confirma",
        "confirmacion",
        "confirme",
        "cuidado",
        "de",
        "decision",
        "desea",
        "deseas",
        "el",
        "eleccion",
        "elemento",
        "en",
        "esta",
        "estas",
        "este",
        "esto",
        "hacer",
        "haga",
        "importante",
        "necesaria",
        "operacion",
        "para",
        "por",
        "favor",
        "proceder",
        "proseguir",
        "que",
        "quiere",
        "quieres",
        "realizar",
        "realmente",
        "registro",
        "requerida",
        "segura",
        "seguro",
        "seleccionado",
        "solicitud",
        "su",
        "tu",
        "usted",
        "verdad",
    ],
    &[
        "a",
        "acao",
        "alerta",
        "atencao",
        "certeza",
        "clique",
        "com",
        "confirmacao",
        "confirmar",
        "decisao",
        "deseja",
        "em",
        "escolha",
        "essa",
        "esse",
        "executar",
        "fazer",
        "isso",
        "isto",
        "item",
        "mesmo",
        "necessaria",
        "o",
        "operacao",
        "pretende",
        "prosseguir",
        "quer",
        "realizar",
        "registo",
        "selecionado",
        "sua",
        "tem",
        "tens",
        "voce",
    ],
];

const BARE_NO: [&str; 4] = ["no", "nein", "non", "nao"];

const POINTS: [&str; 19] = [
    "the", "this", "that", "your", "il", "la", "l", "questo", "questa", "quest", "ce", "cet",
    "cette", "le", "el", "este", "esta", "o", "a",
];

const ASKS_IF_SURE: Phrases = &[
    &["you", "sure"],
    &["you", "really", "sure"],
    &["you", "absolutely", "sure"],
    &["you", "certain"],
    &["sei", "sicuro"],
    &["sei", "sicura"],
    &["davvero", "sicuro"],
    &["davvero", "sicura"],
    &["siete", "sicuri"],
    &["sie", "sicher"],
    &["du", "sicher"],
    &["vous", "sur"],
    &["vous", "sure"],
    &["vous", "surs"],
    &["vous", "certain"],
    &["tu", "sur"],
    &["tu", "sure"],
    &["esta", "seguro"],
    &["esta", "segura"],
    &["estas", "seguro"],
    &["estas", "segura"],
    &["tem", "certeza"],
    &["tens", "certeza"],
];

const ASKS_TO_GO_ON: Phrases = &[
    &["sure"],
    &["certain"],
    &["confirm"],
    &["continue"],
    &["proceed"],
    &["sicuro"],
    &["sicura"],
    &["confermi"],
    &["confermare"],
    &["continuare"],
    &["procedere"],
    &["proseguire"],
    &["sicher"],
    &["bestatigen"],
    &["fortfahren"],
    &["fortsetzen"],
    &["weitermachen"],
    &["confirmer"],
    &["continuer"],
    &["poursuivre"],
    &["seguro"],
    &["segura"],
    &["confirmar"],
    &["continuar"],
    &["proceder"],
    &["proseguir"],
    &["certeza"],
    &["prosseguir"],
];

const ONLY_ABOUT: [&str; 4] = ["about", "bei", "sobre", "quanto"];

const KNOWN_ACTS: [&[&str]; 6] = [
    &[
        "leave",
        "leaving",
        "exit",
        "quit",
        "discard",
        "discarded",
        "discarding",
        "unsaved",
        "lose",
        "lost",
        "rename",
        "renaming",
        "move",
        "moving",
        "save",
        "saving",
        "edit",
        "editing",
        "reload",
        "refresh",
        "restore",
        "switch",
        "switching",
        "skip",
        "archive",
        "export",
        "import",
        "download",
        "copy",
        "duplicate",
        "reopen",
    ],
    &[
        "uscire",
        "esci",
        "lasciare",
        "abbandonare",
        "abbandona",
        "scarta",
        "scartare",
        "perse",
        "persi",
        "perdere",
        "perderai",
        "salvate",
        "rinomina",
        "rinominare",
        "sposta",
        "spostare",
        "salva",
        "salvare",
        "modificare",
        "ricarica",
        "ricaricare",
        "ripristina",
        "saltare",
        "archivia",
        "archiviare",
        "esporta",
        "esportare",
        "importare",
        "scarica",
        "scaricare",
        "copiare",
        "duplicare",
        "riapri",
        "riaprire",
    ],
    &[
        "verlassen",
        "verwerfen",
        "verworfen",
        "ungespeicherte",
        "ungespeicherten",
        "verloren",
        "umbenennen",
        "verschieben",
        "speichern",
        "bearbeiten",
        "wiederherstellen",
        "wechseln",
        "uberspringen",
        "archivieren",
        "exportieren",
        "importieren",
        "herunterladen",
        "kopieren",
        "duplizieren",
    ],
    &[
        "quitter",
        "abandonner",
        "ignorer",
        "perdues",
        "perdus",
        "perdre",
        "enregistrees",
        "renommer",
        "deplacer",
        "enregistrer",
        "modifier",
        "recharger",
        "actualiser",
        "restaurer",
        "archiver",
        "exporter",
        "importer",
        "telecharger",
        "copier",
        "dupliquer",
        "rouvrir",
    ],
    &[
        "salir",
        "abandonar",
        "descartar",
        "perderan",
        "perdera",
        "perder",
        "renombrar",
        "mover",
        "guardar",
        "editar",
        "recargar",
        "restaurar",
        "omitir",
        "archivar",
        "exportar",
        "importar",
        "descargar",
        "copiar",
        "duplicar",
        "reabrir",
    ],
    &[
        "sair",
        "deixar",
        "perdidas",
        "perdidos",
        "renomear",
        "salvar",
        "salvas",
        "recarregar",
        "pular",
        "arquivar",
        "baixar",
    ],
];

const WAYS_BACK: Phrases = &[
    &["undo"],
    &["be", "undone"],
    &["be", "reversed"],
    &["be", "recovered"],
    &["be", "restored"],
];

const NO_WAY_BACK: Phrases = &[
    &["no", "undo"],
    &["not", "reversible"],
    &["no", "way", "back"],
    &["no", "going", "back"],
    &["permanent"],
    &["permanently"],
    &["irreversible"],
    &["irreversibly"],
    &["for", "good"],
    &["gone", "forever"],
    &["lost", "forever"],
    &["non", "puo", "essere", "annullata"],
    &["non", "puo", "essere", "annullato"],
    &["non", "potra", "essere", "annullata"],
    &["non", "potra", "essere", "annullato"],
    &["non", "si", "puo", "annullare"],
    &["non", "puoi", "annullare"],
    &["non", "potrai", "annullare"],
    &["irreversibile"],
    &["definitivamente"],
    &["e", "definitiva"],
    &["e", "definitivo"],
    &["per", "sempre"],
    &["permanente"],
    &["permanentemente"],
    &["nicht", "ruckgangig"],
    &["nicht", "mehr", "ruckgangig"],
    &["unwiderruflich"],
    &["unumkehrbar"],
    &["endgultig"],
    &["dauerhaft"],
    &["fur", "immer"],
    &["peut", "pas", "etre", "annulee"],
    &["peut", "pas", "etre", "annule"],
    &["pourra", "pas", "etre", "annulee"],
    &["pourra", "pas", "etre", "annule"],
    &["pouvez", "pas", "annuler"],
    &["pourrez", "pas", "annuler"],
    &["definitivement"],
    &["est", "definitive"],
    &["est", "definitif"],
    &["pour", "toujours"],
    &["no", "se", "puede", "deshacer"],
    &["no", "se", "podra", "deshacer"],
    &["no", "puede", "deshacerse"],
    &["no", "podras", "deshacer"],
    &["no", "puedes", "deshacer"],
    &["es", "definitivo"],
    &["es", "definitiva"],
    &["para", "siempre"],
    &["nao", "pode", "ser", "desfeita"],
    &["nao", "pode", "ser", "desfeito"],
    &["nao", "podera", "ser", "desfeita"],
    &["nao", "podera", "ser", "desfeito"],
    &["irreversivel"],
    &["para", "sempre"],
];

const STAYS_BY_NAME: Phrases = &[
    &["permanent", "link"],
    &["permanent", "links"],
    &["permanent", "address"],
];

struct Sentence {
    words: Vec<String>,
    is_question: bool,
}

fn sentences_of(text: &str) -> Vec<Sentence> {
    text.split_inclusive(['.', '!', '?', ';', '\u{2026}', '\n'])
        .map(|part| Sentence {
            words: tokens(part),
            is_question: part.ends_with('?'),
        })
        .filter(|sentence| !sentence.words.is_empty())
        .collect()
}

fn longest_at(words: &[String], table: Phrases) -> usize {
    table
        .iter()
        .filter(|phrase| words.len() >= phrase.len() && words[..phrase.len()] == ***phrase)
        .map(|phrase| phrase.len())
        .max()
        .unwrap_or_default()
}

fn has_only(text: &str, tables: &[Phrases]) -> bool {
    let words = tokens(text);
    let mut has_any = false;
    let mut at = 0;
    while at < words.len() {
        let known = tables
            .iter()
            .map(|table| longest_at(&words[at..], table))
            .max()
            .unwrap_or_default();
        let count = known.max(longest_at(&words[at..], JOINS));
        if count == 0 {
            return false;
        }
        has_any |= known > 0;
        at += count;
    }
    has_any
}

pub(super) fn is_bare_yes(text: &str) -> bool {
    has_only(text, &[CONSENTS, GOES_ON])
}

pub(super) fn is_going_on(text: &str) -> bool {
    has_only(text, &[GOES_ON])
}

pub(super) fn is_consent(text: &str) -> bool {
    is_bare_yes(text) && !is_going_on(text)
}

pub(super) fn starts_to_agree(words: &[String]) -> bool {
    starts_with(words, CONSENTS) || starts_with(words, SUBMITS)
}

pub(super) fn ends_to_agree(words: &[String]) -> bool {
    ends_with(words, CONSENTS)
}

pub(super) fn starts_to_go_on(words: &[String]) -> bool {
    starts_with(words, GOES_ON)
}

pub(super) fn ends_to_go_on(words: &[String]) -> bool {
    ends_with(words, GOES_ON)
}

pub(super) fn is_submit_word(text: &str) -> bool {
    has_only(text, &[SUBMITS, GOES_ON]) && !is_going_on(text)
}

fn is_way_out(word: &str) -> bool {
    cancels(word) || closes(word)
}

fn is_filler(word: &str) -> bool {
    word.chars().all(char::is_numeric)
        || BARE_NO.contains(&word)
        || SAYS_NOTHING.iter().any(|table| table.contains(&word))
        || is_bare_yes(word)
}

fn has_object(Sentence { words, is_question }: &Sentence, at: usize) -> bool {
    let is_pointing = words
        .get(at + 1)
        .is_some_and(|next| POINTS.contains(&next.as_str()));
    let has_company = words
        .iter()
        .any(|word| !is_way_out(word) && !is_bare_yes(word) && !BARE_NO.contains(&word.as_str()));
    is_pointing || (*is_question && has_company)
}

fn tells(sentence: &Sentence, at: usize) -> bool {
    let word = sentence.words[at].as_str();
    match is_way_out(word) {
        true => has_object(sentence, at),
        false => !is_filler(word),
    }
}

fn tells_from(sentence: &Sentence, start: usize) -> bool {
    (start..sentence.words.len()).any(|at| tells(sentence, at))
}

fn end_of_last(words: &[String], table: Phrases) -> Option<usize> {
    (0..words.len())
        .rev()
        .map(|at| (at, longest_at(&words[at..], table)))
        .find(|(_, count)| *count > 0)
        .map(|(at, count)| at + count)
}

fn asks_blindly(sentence: &Sentence) -> bool {
    let asked = end_of_last(&sentence.words, ASKS_IF_SURE);
    let gone_on = match sentence.is_question {
        true => end_of_last(&sentence.words, ASKS_TO_GO_ON),
        false => None,
    };
    let Some(end) = asked.max(gone_on) else {
        return false;
    };
    let is_only_about = sentence
        .words
        .get(end)
        .is_some_and(|next| ONLY_ABOUT.contains(&next.as_str()));
    is_only_about || !tells_from(sentence, end)
}

fn names_an_act(sentence: &Sentence) -> bool {
    sentence.words.iter().enumerate().any(|(at, word)| {
        KNOWN_ACTS
            .iter()
            .any(|table| table.contains(&word.as_str()))
            || (closes(word) && has_object(sentence, at))
    })
}

pub(super) fn explains(text: &str) -> bool {
    let sentences = sentences_of(text);
    if sentences.iter().any(asks_blindly) {
        return sentences.iter().any(names_an_act);
    }
    sentences.iter().any(|sentence| tells_from(sentence, 0))
}

pub(super) fn asks_if_sure(text: &str) -> bool {
    sentences_of(text).iter().any(asks_blindly)
}

pub(super) fn only_asks(text: &str) -> bool {
    !tokens(text).is_empty() && !explains(text)
}

fn denies_a_way_back(words: &[String]) -> bool {
    words.iter().enumerate().any(|(at, word)| {
        let is_denied = word.ends_with("not") || word == "t";
        is_denied && longest_at(&words[at + 1..], WAYS_BACK) > 0
    })
}

pub(super) fn has_no_way_back(text: &str) -> bool {
    let mut words = tokens(text);
    while let Some(at) = (0..words.len()).find(|at| longest_at(&words[*at..], STAYS_BY_NAME) > 0) {
        words.remove(at);
    }
    has_phrase(&words, NO_WAY_BACK) || denies_a_way_back(&words)
}

#[cfg(test)]
mod tests {
    use super::*;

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
    }

    #[test]
    fn hears_an_explanation_only_in_words_that_tell_something() {
        assert!(explains("Leave this page?"));
        for text in ["", "Yes", "OK Cancel", "Yes No", "42", "Are you sure?"] {
            assert!(!explains(text), "{text}");
        }
        assert!(!only_asks(""));
        assert!(only_asks("Are you sure?"));
    }
}
