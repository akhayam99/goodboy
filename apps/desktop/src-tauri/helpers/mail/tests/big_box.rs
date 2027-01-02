#![cfg(target_os = "macos")]

use std::sync::{Mutex, PoisonError};
use std::time::{Duration, Instant};

use goodboy_mail::script::run;
use goodboy_mail::verbs::script_of;
use goodboy_mail_wire::message::Verb;

const ALL: [Verb; 8] = [
    Verb::Alive,
    Verb::Accounts,
    Verb::Boxes,
    Verb::Fetch,
    Verb::Newest,
    Verb::Mails,
    Verb::Open,
    Verb::Draft,
];
const TOO_SLOW: i32 = -1712;
const LOOKS_PER_MAIL: usize = 2;
const HELPER_LIMIT: Duration = Duration::from_secs(40);
const LONG_LISTS: [&str; 3] = ["allIds", "allDates", "allSizes"];
const LOOK: &str = "set received to item place of my allDates\n";
const STAND_IN: &str = include_str!("stand_in.applescript");
const FROM_THE_INDEX: [&str; 3] = ["id", "date received", "message size"];
const FROM_THE_MAIL: [&str; 6] = [
    "message id",
    "source",
    "all headers",
    "reply to",
    "mail attachment",
    "content",
];
const ONE_MAIL: [&str; 2] = ["m", "answer"];
const ANSWERED_BY: [(&str, &str); 14] = [
    (
        "application id \"com.apple.mail\" is not running",
        "(item 1 of argv) is \"CLOSED\"",
    ),
    (
        "set wanted to account id (item 1 of argv)",
        "set wanted to my accountNamed(item 1 of argv)",
    ),
    ("check for new mail for wanted", "my askedToFetch(wanted)"),
    ("tell application id \"com.apple.mail\"", "tell me"),
    (
        "mailbox (item 3 of argv) of (account id (item 2 of argv))",
        "\"INBOX\"",
    ),
    ("id of every message of box", "my askedOfAll(\"id\")"),
    (
        "date received of every message of box",
        "my askedOfAll(\"date\")",
    ),
    (
        "message size of every message of box",
        "my askedOfAll(\"size\")",
    ),
    (
        "«class mssg» id (item place of my allIds) of box",
        "item place of my allIds",
    ),
    ("date received of m\n", "my askedOfOne(\"date\", m)\n"),
    ("message size of m\n", "my askedOfOne(\"size\", m)\n"),
    (
        "«class mssg» id (wanted as integer) of box",
        "wanted as integer",
    ),
    ("«class mssg» id wanted of box", "wanted"),
    ("(message size of m) ≤ most", "most > 0"),
];

static ONE_AT_A_TIME: Mutex<()> = Mutex::new(());

struct Stand<'a> {
    total: usize,
    shape: &'a str,
    coming: usize,
    most: usize,
}

struct Row {
    id: usize,
    size: usize,
}

fn is_a_word_at(line: &str, place: usize) -> bool {
    !line[..place].ends_with(|before: char| before.is_alphanumeric())
}

fn is_asked_of_many(line: &str, property: &str) -> bool {
    line.match_indices(property)
        .filter(|(place, _)| is_a_word_at(line, *place))
        .filter_map(|(place, _)| {
            let rest = &line[place + property.len()..];
            rest.strip_prefix(" of ")
                .or_else(|| rest.strip_prefix("s of "))
        })
        .any(|owner| {
            let end = owner
                .find(|next: char| !next.is_alphanumeric())
                .unwrap_or(owner.len());
            !ONE_MAIL.contains(&&owner[..end])
        })
}

fn is_of_every_mail_and_not_measured(line: &str) -> bool {
    let Some((before, _)) = line.split_once("every message") else {
        return false;
    };
    let asked = before.rsplit(" to ").next().unwrap_or_default().trim();
    !FROM_THE_INDEX
        .iter()
        .any(|property| asked == format!("{property} of"))
}

fn question_that_grows(script: &str) -> Option<&str> {
    script.lines().find(|line| {
        let is_a_range = line.contains("message") && line.contains(" thru ");
        is_a_range
            || line.contains("whose")
            || line.contains("messages of")
            || line.contains("first message")
            || line.contains("last message")
            || is_of_every_mail_and_not_measured(line)
            || FROM_THE_MAIL
                .iter()
                .any(|property| is_asked_of_many(line, property))
    })
}

fn stood_in(verb: Verb) -> Result<String, i32> {
    let script = script_of(verb).unwrap();
    if question_that_grows(script).is_some() {
        return Err(TOO_SLOW);
    }
    let mut text = script.to_string();
    for (question, answer) in ANSWERED_BY {
        text = text.replace(question, answer);
    }
    Ok(text)
}

fn asked(stand: &Stand<'_>) -> Result<Vec<String>, i32> {
    let _turn = ONE_AT_A_TIME.lock().unwrap_or_else(PoisonError::into_inner);
    asked_in_turn(stand)
}

fn asked_in_turn(stand: &Stand<'_>) -> Result<Vec<String>, i32> {
    let said = said_by(&filled(stand)?, stand)?;
    Ok(said.split("|r").map(str::to_string).collect())
}

fn filled(stand: &Stand<'_>) -> Result<String, i32> {
    let fill = format!(
        "on run argv\n\tmy fillStandIn({}, \"{}\", {})\n",
        stand.total, stand.shape, stand.coming
    );
    Ok(stood_in(Verb::Newest)?.replace("on run argv\n", &fill) + STAND_IN)
}

fn said_by(text: &str, stand: &Stand<'_>) -> Result<String, i32> {
    let args = ["|", "AAAA-1", "INBOX", &stand.most.to_string()].map(str::to_string);
    run(text, &args)
}

fn rows_of(lines: &[String]) -> Vec<Row> {
    let mut rows: Vec<Row> = lines[1..]
        .iter()
        .map(|line| {
            let fields: Vec<&str> = line.split("|f").collect();
            assert_eq!(fields.len(), 3, "{line}");
            Row {
                id: fields[0].parse().unwrap(),
                size: fields[2].parse().unwrap(),
            }
        })
        .collect();
    rows.sort_by_key(|row| row.id);
    rows
}

fn size_of(id: usize) -> usize {
    match id >= 900_000 {
        true => 1,
        false => 1_000 + id,
    }
}

#[test]
fn no_script_asks_many_mails_for_what_only_the_mail_itself_holds() {
    for verb in ALL {
        assert_eq!(question_that_grows(script_of(verb).unwrap()), None);
    }
    for old in [
        "set allIds to id of messages firstPlace thru lastPlace of box",
        "set found to every message of box whose date received > since",
        "set allNames to message id of every message of box",
        "set found to source of every message of box",
        "set found to all headers of every message of box",
        "set found to reply to of every message of box",
        "set found to content of every message of box",
        "set found to mail attachments of every message of box",
        "set found to mail attachment of every message of box",
        "set found to subject of every message of box",
        "set found to every message of box",
        "set found to message id of messages 1 thru 25 of box",
        "set found to message id of messages of box",
        "set found to source of (first message of box)",
        "set found to source of found",
        "set found to {id, message id} of every message of box",
        "set found to (every message of box where message id is answeredId)",
    ] {
        assert!(question_that_grows(old).is_some());
    }
}

#[test]
fn a_box_of_thousands_gives_its_newest_mails_in_any_order() {
    for (shape, first) in [
        ("front", 1),
        ("back", 1),
        ("mixed", 1),
        ("stray", 0),
        ("undated", 2),
    ] {
        let stand = Stand {
            total: 13_787,
            shape,
            coming: 0,
            most: 500,
        };
        let lines = asked(&stand).unwrap();
        assert_eq!(lines[0], "13787", "{shape}");
        let rows = rows_of(&lines);
        let ids: Vec<usize> = rows.iter().map(|row| row.id).collect();
        let newest: Vec<usize> = (first..first + 500).collect();
        assert_eq!(ids, newest, "{shape}");
        assert!(rows.iter().all(|row| row.size == size_of(row.id)));
    }
}

fn copies_a_long_list(line: &str) -> bool {
    line.contains("item")
        && LONG_LISTS
            .iter()
            .any(|list| line.contains(&format!("of {list}")))
}

fn looks_and_rows(stand: &Stand<'_>) -> (usize, Vec<Row>) {
    let counted = format!("set my looks to (my looks) + 1\n{LOOK}");
    let text = filled(stand).unwrap().replace(LOOK, &counted).replace(
        "return out as text",
        "return (my looks as text) & \"|l\" & (out as text)",
    );
    let said = said_by(&format!("property looks : 0\n{text}"), stand).unwrap();
    let (looks, rest) = said.split_once("|l").unwrap();
    let lines: Vec<String> = rest.split("|r").map(str::to_string).collect();
    (looks.parse().unwrap(), rows_of(&lines))
}

#[test]
fn a_box_of_a_hundred_thousand_is_cut_by_looking_at_each_mail_about_once() {
    let stand = Stand {
        total: 100_000,
        shape: "mixed",
        coming: 0,
        most: 500,
    };
    let _turn = ONE_AT_A_TIME.lock().unwrap_or_else(PoisonError::into_inner);
    let started = Instant::now();
    let (looks, rows) = looks_and_rows(&stand);
    let took = started.elapsed();
    assert_eq!((rows.len(), rows[499].id), (500, 500));
    assert!(looks >= stand.total, "{looks} looks");
    assert!(looks < stand.total * LOOKS_PER_MAIL, "{looks} looks");
    assert!(took < HELPER_LIMIT, "{took:?}");
}

#[test]
fn no_loop_copies_a_long_list_to_read_one_mail() {
    let script = script_of(Verb::Newest).unwrap();
    assert!(script.contains(LOOK));
    assert_eq!(script.lines().find(|line| copies_a_long_list(line)), None);
    for slow in [
        "set received to item place of allDates",
        "set weight to item spot of allSizes",
        "if (item (place + 1) of allIds) is wanted then",
        "set oldest to item (item 1 of places) of allDates",
    ] {
        assert!(copies_a_long_list(slow), "{slow}");
    }
}

#[test]
fn a_small_box_and_an_empty_one_are_given_whole() {
    for (total, most, expected) in [(0, 500, 0), (0, 0, 0), (1, 500, 1), (500, 500, 500)] {
        let stand = Stand {
            total,
            shape: "front",
            coming: 0,
            most,
        };
        let lines = asked(&stand).unwrap();
        assert_eq!(lines[0], total.to_string());
        assert_eq!(rows_of(&lines).len(), expected);
    }
}

#[test]
fn a_mail_that_arrives_between_two_questions_never_shifts_the_others() {
    for coming in [1, 40] {
        let stand = Stand {
            total: 2_000,
            shape: "front",
            coming,
            most: 30,
        };
        let lines = asked(&stand).unwrap();
        let rows = rows_of(&lines);
        assert_eq!(rows.len(), 30);
        assert!(rows.iter().any(|row| row.id >= 900_000));
        assert!(rows.iter().all(|row| row.size == size_of(row.id)));
    }
}

#[test]
fn the_watcher_hears_the_count_and_both_ends() {
    let stand = Stand {
        total: 13_787,
        shape: "front",
        coming: 0,
        most: 0,
    };
    assert_eq!(asked(&stand).unwrap(), ["13787|f1|f13787"]);
}

fn mails(ids: &[&str]) -> Vec<String> {
    let _turn = ONE_AT_A_TIME.lock().unwrap_or_else(PoisonError::into_inner);
    let text = stood_in(Verb::Mails)
        .unwrap()
        .replace("(source of m)", "(my askedOfMail(\"source\", m))")
        .replace("(all headers of m)", "\"\"")
        .replace("name of every mail attachment of m", "{}")
        + STAND_IN;
    let args: Vec<String> = ["|", "AAAA-1", "INBOX", "3000000", "0"]
        .iter()
        .chain(ids)
        .map(ToString::to_string)
        .collect();
    let said = run(&text, &args).unwrap();
    said.split("|r").map(str::to_string).collect()
}

#[test]
fn the_texts_stop_at_the_first_mail_that_is_slow_or_never_comes() {
    assert_eq!(
        mails(&["1", "8", "2"]),
        ["1|fsource|fsource 1", "8|fmissed", "2|fsource|fsource 2"]
    );
    assert_eq!(
        mails(&["1", "7", "2"]),
        ["1|fsource|fsource 1", "7|fsource|fsource 7", "slow"]
    );
    assert_eq!(mails(&["1", "9", "2"]), ["1|fsource|fsource 1", "9|flate"]);
}

#[test]
fn many_mails_that_are_a_little_slow_do_not_add_up() {
    let said = mails(&["11", "12", "13", "14", "15", "16"]);
    assert!((1..=4).contains(&said.len()), "{said:?}");
}

#[test]
fn a_fetch_is_asked_of_one_account_and_never_of_a_mail_that_is_closed() {
    let _turn = ONE_AT_A_TIME.lock().unwrap_or_else(PoisonError::into_inner);
    let text = stood_in(Verb::Fetch).unwrap() + STAND_IN;
    let fetch = |account: &str| run(&text, &[account.to_string()]);
    assert_eq!(fetch("AAAA-1"), Ok("asked".to_string()));
    assert_eq!(fetch("GONE"), Err(-1728));
    assert_eq!(fetch("CLOSED"), Err(-600));
}

fn answered(uid: &str, name: &str) -> String {
    let _turn = ONE_AT_A_TIME.lock().unwrap_or_else(PoisonError::into_inner);
    let text = stood_in(Verb::Draft).unwrap();
    let (checks, _) = text.split_once("if not my isOnePerson").unwrap();
    let checks: String = checks
        .replace("(message id of m)", "(my askedOfMail(\"message id\", m))")
        .lines()
        .filter(|line| !line.contains("make new"))
        .map(|line| format!("{line}\n"))
        .collect();
    let text =
        format!("{checks}\nreturn \"found\"\nend if\nend tell\nend timeout\nend run\n{STAND_IN}");
    let args = ["|", "AAAA-1", "INBOX", uid, "", "", "", "", name].map(str::to_string);
    run(&text, &args).unwrap()
}

#[test]
fn an_answered_mail_is_named_by_its_id_and_checked_before_the_answer() {
    assert_eq!(answered("5", "message id 5"), "found");
    assert_eq!(answered("5", "message id 6"), "gone");
    assert_eq!(answered("0", "message id 5"), "gone");
    assert_eq!(answered("5", "uid:inbox:5"), "found");
}
