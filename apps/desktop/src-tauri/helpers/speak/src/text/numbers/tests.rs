use std::time::{Duration, Instant};

use rand::rngs::StdRng;
use rand::{Rng, SeedableRng};

use crate::text::spoken::spoken;

const LANGUAGES: [&str; 5] = ["en", "it", "es", "fr", "de"];
const TEXTS_PER_LANGUAGE: usize = 10_000;

fn check(language: &str, cases: &[(&str, &str)]) {
    let wrong = cases
        .iter()
        .map(|(written, said)| (written, said, spoken(written, language)))
        .filter(|(_, said, heard)| heard != *said)
        .map(|(written, said, heard)| format!("{written}\n  want {said}\n  got  {heard}"))
        .collect::<Vec<_>>();
    assert!(wrong.is_empty(), "{language}\n{}", wrong.join("\n"));
}

#[test]
fn italian_numbers_are_words() {
    check(
        "it",
        &[
            ("Ci sono 3 nuove attivit\u{e0}.", "Ci sono tre nuove attivit\u{e0}."),
            ("Ho cambiato 1 file e 1 riga.", "Ho cambiato un file e una riga."),
            ("Resta 1 issue e 1 sprint.", "Resta un'issue e uno sprint."),
            ("Ne manca 1.", "Ne manca uno."),
            ("Sono 21, 28 e 33 test.", "Sono ventuno, ventotto e trentatr\u{e9} test."),
            (
                "Ha 1.234 righe e 2.000.000 di token.",
                "Ha mille duecentotrentaquattro righe e due milioni di token.",
            ),
            ("Sono 3.000.000 righe.", "Sono tre milioni di righe."),
            ("La riunione \u{e8} alle 10:30.", "La riunione \u{e8} alle dieci e trenta."),
            ("Dalle 9:05 alle 17:00.", "Dalle nove e cinque alle diciassette."),
            ("Pranzo all'1:30.", "Pranzo all'una e trenta."),
            ("Dopo 12 min, 2m, 3h e 45s.", "Dopo dodici minuti, due minuti, tre ore e quarantacinque secondi."),
            ("Dura 1h30m.", "Dura un'ora e trenta minuti."),
            ("Copertura al 87,5%.", "Copertura al ottantasette virgola cinque per cento."),
            ("Costa $2.36 o 50,00 \u{20ac}.", "Costa due dollari e trentasei centesimi o cinquanta euro."),
            ("Scade il 24/12 e il 2026-12-24.", "Scade il ventiquattro dicembre e il ventiquattro dicembre duemila ventisei."),
            ("Il 24 dicembre e il 1 gennaio.", "Il ventiquattro dicembre e il primo gennaio."),
            ("Il 3\u{ba} tentativo e la 2\u{aa} prova.", "Il terzo tentativo e la seconda prova."),
            ("Esce la 0.66.7, poi la v0.66.8.", "Esce la zero punto sessantasei punto sette, poi la versione zero punto sessantasei punto otto."),
            ("La #318 chiude NW-482.", "La numero trecentodiciotto chiude enne vu doppia quattrocentottantadue."),
            ("Servono 3-5 giorni.", "Servono da tre a cinque giorni."),
            ("Siamo a -3 gradi.", "Siamo a meno tre gradi."),
            ("Pesa 4.7 MB.", "Pesa quattro virgola sette megabyte."),
            ("Uso Opus 5.6 e GPT-5.6.", "Uso Opus cinque punto sei e gi pi ti cinque punto sei."),
            ("Passano 3/5 controlli.", "Passano tre su cinque controlli."),
        ],
    );
}

#[test]
fn english_numbers_are_words() {
    check(
        "en",
        &[
            ("There are 3 new tasks.", "There are three new tasks."),
            ("It has 1,234 lines and 2,000,000 tokens.", "It has one thousand two hundred thirty-four lines and two million tokens."),
            ("Pi is 3.14.", "Pi is three point one four."),
            ("Meet at 10:30, 9:05 or 17:00.", "Meet at ten thirty, nine oh five or five P M."),
            ("At 5:30 PM and at 9:00.", "At five thirty P M and at nine o'clock."),
            ("It took 12 min, 2m, 3h and 45s.", "It took twelve minutes, two minutes, three hours and forty-five seconds."),
            ("After 1 min.", "After one minute."),
            ("Coverage is 87.5%.", "Coverage is eighty-seven point five percent."),
            ("It cost $2.36, then $0.04 and 50.00 \u{20ac}.", "It cost two dollars and thirty-six cents, then four cents and fifty euros."),
            ("Due 24/12, on 2026-12-24.", "Due December twenty-fourth, on December twenty-fourth, twenty twenty-six."),
            ("On December 24 or 24 December.", "On December twenty-fourth or December twenty-fourth."),
            ("The 1st, 2nd, 3rd, 20th and 21st.", "The first, second, third, twentieth and twenty-first."),
            ("From 0.66.7 to v0.66.8.", "From zero point sixty-six point seven to version zero point sixty-six point eight."),
            ("Merged #318 for NW-482.", "Merged number three hundred eighteen for N W four hundred eighty-two."),
            ("Give it 3-5 days.", "Give it three to five days."),
            ("It is -3 now.", "It is minus three now."),
            ("It weighs 4.7 MB.", "It weighs four point seven megabytes."),
            ("Use Opus 5.6 and GPT-5.6.", "Use Opus five point six and G P T five point six."),
            ("Checks are at 3/5.", "Checks are at three of five."),
            ("Used 1.5M tokens, 4x more.", "Used one million five hundred thousand tokens, four times more."),
        ],
    );
}

#[test]
fn spanish_numbers_are_words() {
    check(
        "es",
        &[
            ("Hay 3 tareas nuevas.", "Hay tres tareas nuevas."),
            ("Cambia 1 archivo y 1 l\u{ed}nea.", "Cambia un archivo y una l\u{ed}nea."),
            ("Hay 21 archivos, 21 l\u{ed}neas y 200 pruebas.", "Hay veinti\u{fa}n archivos, veintiuna l\u{ed}neas y doscientas pruebas."),
            ("Queda 1.", "Queda uno."),
            ("Son 1.234.567 tokens.", "Son un mill\u{f3}n doscientos treinta y cuatro mil quinientos sesenta y siete tokens."),
            ("La reuni\u{f3}n es a las 10:30, no a las 9:05.", "La reuni\u{f3}n es a las diez y treinta, no a las nueve y cinco."),
            ("A la 1:00 o a las 17:00.", "A la una o a las diecisiete."),
            ("Tarda 12 min, 2m, 3h y 45s.", "Tarda doce minutos, dos minutos, tres horas y cuarenta y cinco segundos."),
            ("Va al 87,5%.", "Va al ochenta y siete coma cinco por ciento."),
            ("Cuesta $2.36 o 50,00 \u{20ac}.", "Cuesta dos d\u{f3}lares y treinta y seis centavos o cincuenta euros."),
            ("El 24/12, o sea 2026-12-24.", "El veinticuatro de diciembre, o sea veinticuatro de diciembre de dos mil veintis\u{e9}is."),
            ("El 24 de diciembre.", "El veinticuatro de diciembre."),
            ("El 3\u{ba} intento y la 2\u{aa} prueba.", "El tercer intento y la segunda prueba."),
            ("Sale la v0.66.7.", "Sale la versi\u{f3}n cero punto sesenta y seis punto siete."),
            ("La #318 cierra NW-482.", "La n\u{fa}mero trescientos dieciocho cierra ene uve doble cuatrocientos ochenta y dos."),
            ("Faltan 3-5 d\u{ed}as.", "Faltan tres a cinco d\u{ed}as."),
            ("Estamos a -3 grados.", "Estamos a menos tres grados."),
            ("Pesa 4,7 MB.", "Pesa cuatro coma siete megabytes."),
            ("Uso Opus 5.6 y GPT-5.6.", "Uso Opus cinco punto seis y ge pe te cinco punto seis."),
        ],
    );
}

#[test]
fn french_numbers_are_words() {
    check(
        "fr",
        &[
            ("Il y a 3 nouvelles t\u{e2}ches.", "Il y a trois nouvelles t\u{e2}ches."),
            ("Il reste 1 fichier et 1 ligne.", "Il reste un fichier et une ligne."),
            ("J'ai 21 fichiers, 21 lignes et 81 tests.", "J'ai vingt et un fichiers, vingt et une lignes et quatre-vingt-un tests."),
            ("Donc 71, 80 et 99.", "Donc soixante et onze, quatre-vingts et quatre-vingt-dix-neuf."),
            ("Il y a 1 234 lignes et 2\u{202f}000\u{202f}000 octets.", "Il y a mille deux cent trente-quatre lignes et deux millions d'octets."),
            ("La r\u{e9}union est \u{e0} 10 h 30.", "La r\u{e9}union est \u{e0} dix heures trente."),
            ("\u{c0} 10:30, 9h05 ou 17:00.", "\u{c0} dix heures trente, neuf heures cinq ou dix-sept heures."),
            ("Apr\u{e8}s 12 min, 2m, 3h et 45s.", "Apr\u{e8}s douze minutes, deux minutes, trois heures et quarante-cinq secondes."),
            ("Dans 21 min.", "Dans vingt et une minutes."),
            ("On est \u{e0} 87,5 %.", "On est \u{e0} quatre-vingt-sept virgule cinq pour cent."),
            ("Co\u{fb}t $2.36 ou 50,00 \u{20ac}.", "Co\u{fb}t deux dollars et trente-six centimes ou cinquante euros."),
            ("Le 24/12, soit 2026-12-24.", "Le vingt-quatre d\u{e9}cembre, soit vingt-quatre d\u{e9}cembre deux mille vingt-six."),
            ("Le 1er essai, la 2e fois, le 1 mai.", "Le premier essai, la deuxi\u{e8}me fois, le premier mai."),
            ("La v0.66.7 sort.", "La version z\u{e9}ro point soixante-six point sept sort."),
            ("La #318 ferme NW-482.", "La num\u{e9}ro trois cent dix-huit ferme enne double v\u{e9} quatre cent quatre-vingt-deux."),
            ("Il faut 3-5 jours.", "Il faut trois \u{e0} cinq jours."),
            ("Il fait -3.", "Il fait moins trois."),
            ("Il p\u{e8}se 4,7 Mo.", "Il p\u{e8}se quatre virgule sept m\u{e9}gaoctets."),
            ("J'utilise Opus 5.6 et GPT-5.6.", "J'utilise Opus cinq point six et g\u{e9} p\u{e9} t\u{e9} cinq point six."),
        ],
    );
}

#[test]
fn german_numbers_are_words() {
    check(
        "de",
        &[
            ("Es gibt 3 neue Aufgaben.", "Es gibt drei neue Aufgaben."),
            ("Es gibt 1 Fehler in 1 Datei.", "Es gibt einen Fehler in einer Datei."),
            ("Noch 1 Projekt.", "Noch ein Projekt."),
            ("Es bleibt 1.", "Es bleibt eins."),
            ("Ich habe 21 Dateien und 101 Tests.", "Ich habe einundzwanzig Dateien und einhunderteins Tests."),
            ("Das sind 1.234 Zeilen.", "Das sind eintausend zweihundertvierunddrei\u{df}ig Zeilen."),
            ("Das Treffen ist um 10:30 Uhr.", "Das Treffen ist um zehn Uhr drei\u{df}ig."),
            ("Um 9:05, 17:00 oder 10 Uhr.", "Um neun Uhr f\u{fc}nf, siebzehn Uhr oder zehn Uhr."),
            ("Nach 12 min, 2m, 3h und 45s.", "Nach zw\u{f6}lf Minuten, zwei Minuten, drei Stunden und f\u{fc}nfundvierzig Sekunden."),
            ("Es sind 87,5 %.", "Es sind siebenundachtzig Komma f\u{fc}nf Prozent."),
            ("Das kostet $2.36 oder 50,00 \u{20ac}.", "Das kostet zwei Dollar und sechsunddrei\u{df}ig Cent oder f\u{fc}nfzig Euro."),
            ("Am 24.12. und am 24.12.2026.", "Am vierundzwanzigsten Dezember und am vierundzwanzigsten Dezember zweitausend sechsundzwanzig."),
            ("Der 24. Dezember, am 24. Dezember.", "Der vierundzwanzigste Dezember, am vierundzwanzigsten Dezember."),
            ("Fertig bis 2026-12-24.", "Fertig bis vierundzwanzigsten Dezember zweitausend sechsundzwanzig."),
            ("Das war der 3. Versuch in der 2. Runde.", "Das war der dritte Versuch in der zweiten Runde."),
            ("Ich habe 3. Danach mehr.", "Ich habe drei. Danach mehr."),
            ("Heute kommt v0.66.7.", "Heute kommt Version null Punkt sechsundsechzig Punkt sieben."),
            ("Die #318 schlie\u{df}t NW-482.", "Die Nummer dreihundertachtzehn schlie\u{df}t enn we vierhundertzweiundachtzig."),
            ("In 3-5 Tagen.", "In drei bis f\u{fc}nf Tagen."),
            ("Es sind -3 Grad.", "Es sind minus drei Grad."),
            ("Das sind 4,7 MB.", "Das sind vier Komma sieben Megabyte."),
            ("Mit Opus 5.6 und GPT-5.6.", "Mit Opus f\u{fc}nf Punkt sechs und ge pe te f\u{fc}nf Punkt sechs."),
        ],
    );
}

#[test]
fn a_hash_a_long_id_a_link_and_a_path_are_not_spelled() {
    check(
        "en",
        &[
            ("Pushed 3f2a9bc to main.", "Pushed commit to main."),
            ("The commit 3f2a9bc is on main.", "The commit is on main."),
            ("It ends with commit 3f2a9bc.", "It ends with commit."),
            (
                "Session 7c9e6679-7425-40de-944b-e07fc1f90ae7 is idle.",
                "Session is idle.",
            ),
            (
                "See https://www.harborline.dev/runs/12345.",
                "See harborline dot dev.",
            ),
            (
                "Open apps/desktop/m264.sql now.",
                "Open m two hundred sixty-four dot sql now.",
            ),
            (
                "The model claude-opus-5-6-20261101 runs.",
                "The model claude opus five six runs.",
            ),
        ],
    );
}

#[test]
fn a_name_with_a_dash_is_words_and_api_is_letters() {
    check(
        "en",
        &[(
            "Merge payments-api and ledger-core.",
            "Merge payments A P I and ledger core.",
        )],
    );
    check(
        "it",
        &[("Il branch di ledger-core.", "Il branch di ledger core.")],
    );
    check(
        "es",
        &[("La rama de payments-api.", "La rama de payments a pe i.")],
    );
    check(
        "fr",
        &[(
            "La branche de payments-api.",
            "La branche de payments a p\u{e9} i.",
        )],
    );
    check(
        "de",
        &[(
            "Der Branch von payments-api.",
            "Der Branch von payments a pe i.",
        )],
    );
}

#[test]
fn a_number_that_is_not_understood_is_said_digit_by_digit() {
    check(
        "en",
        &[
            ("Code 007.", "Code zero zero seven."),
            (
                "Call 1234567890.",
                "Call one two three four five six seven eight nine zero.",
            ),
            ("Odd 1,2,3 here.", "Odd one, two, three here."),
            ("At 25:99.", "At two five, nine nine."),
        ],
    );
    check("it", &[("Codice 007.", "Codice zero zero sette.")]);
}

#[test]
fn a_change_a_speed_and_a_range_of_times_are_understood() {
    check(
        "en",
        &[
            ("It is +12/-3 lines.", "It is plus twelve, minus three lines."),
            (
                "At 4.7 MB/s and $1.2M.",
                "At four point seven megabytes per second and one million two hundred thousand dollars.",
            ),
            (
                "Free 10:30-11:00.",
                "Free ten thirty to eleven o'clock.",
            ),
        ],
    );
    check(
        "it",
        &[
            ("Tra 3-5 giorni.", "Tra tre e cinque giorni."),
            ("Fase 1 completata.", "Fase uno completata."),
            ("Ci sono 20 \u{b0}C.", "Ci sono venti gradi."),
        ],
    );
    check(
        "de",
        &[
            ("Vor 1 h, vor 3d.", "Vor einer Stunde, vor drei Tagen."),
            ("Noch 1 offen.", "Noch eins offen."),
        ],
    );
}

#[test]
fn a_date_that_can_be_two_days_is_read_as_written() {
    check("en", &[("Due on 3/5.", "Due on three slash five.")]);
    check("it", &[("Scade il 3/5.", "Scade il tre maggio.")]);
}

const PARTS: [&str; 52] = [
    "0",
    "1",
    "3",
    "12",
    "21",
    "101",
    "2026",
    "999999999",
    "007",
    "12345678901234567890",
    ".",
    ",",
    ":",
    "/",
    "-",
    "\u{2013}",
    "+",
    "#",
    "$",
    "\u{20ac}",
    "%",
    "v",
    "x",
    "h",
    "m",
    "min",
    "s",
    "MB",
    "MB/s",
    "k",
    "M",
    " ",
    " ",
    " ",
    "\u{a0}",
    "\u{202f}",
    "\u{ba}",
    "\u{b0}",
    "\u{bd}",
    "\u{b2}",
    "\u{2167}",
    "\u{663}",
    "e",
    "st",
    "NW",
    "abc",
    "'",
    "(",
    ")",
    "Dezember",
    "dicembre",
    "file",
];

fn generated(random: &mut StdRng) -> String {
    let count = random.random_range(1..24);
    (0..count)
        .map(|_| match random.random_range(0..8) {
            0 => random.random_range(0..3_000_000_u32).to_string(),
            1 => char::from(random.random_range(33..127_u8)).to_string(),
            2 => char::from_u32(random.random_range(0xa1..0x2fff))
                .unwrap_or(' ')
                .to_string(),
            _ => PARTS[random.random_range(0..PARTS.len())].to_string(),
        })
        .collect()
}

#[test]
fn no_text_that_reaches_the_voice_holds_a_digit() {
    for language in LANGUAGES {
        let mut random = StdRng::seed_from_u64(66);
        for _ in 0..TEXTS_PER_LANGUAGE {
            let written = generated(&mut random);
            let said = spoken(&written, language);
            assert!(
                !said.contains(char::is_numeric),
                "{language}: {written:?} gives {said:?}"
            );
        }
    }
}

#[test]
fn every_whole_number_and_every_day_has_words_in_every_language() {
    for language in LANGUAGES {
        for number in (0..3_000).chain((3_000..999_999_999).step_by(1_234_567)) {
            let said = spoken(&format!("a {number} b"), language);
            assert!(
                !said.contains(char::is_numeric) && said.len() >= 6,
                "{said}"
            );
        }
    }
}

fn time_for(written: &str, language: &str) -> Duration {
    (0..3)
        .map(|_| {
            let started = Instant::now();
            spoken(written, language);
            started.elapsed()
        })
        .min()
        .unwrap_or_default()
}

#[test]
fn a_text_eight_times_longer_takes_about_eight_times_as_long() {
    let seeds = [
        "111,",
        "111.",
        "1-",
        "1:",
        "1/",
        "a1-",
        "1 111 ",
        "24. ",
        "#1 ",
        "[",
        "1h ",
        "v1.",
        "_a",
        "3f2a9bc ",
        "$1 ",
        "1",
        "a",
        "'1",
        "1\u{bd}",
        "*",
        "`",
        "<",
        "/a",
        "1 000 000 ",
    ];
    for language in LANGUAGES {
        for seed in seeds {
            let small = time_for(&seed.repeat(16_000 / seed.len()), language);
            let large = time_for(&seed.repeat(128_000 / seed.len()), language);
            let limit = small.max(Duration::from_millis(2)) * 30;
            assert!(
                large < limit,
                "{language} {seed:?}: {small:?} then {large:?}"
            );
        }
    }
}
