use goodboy_mail_wire::message::Verb;

pub fn script_of(verb: Verb) -> Option<&'static str> {
    match verb {
        Verb::State => None,
        Verb::Alive => Some(include_str!("scripts/alive.applescript")),
        Verb::Accounts => Some(include_str!("scripts/accounts.applescript")),
        Verb::Boxes => Some(include_str!("scripts/boxes.applescript")),
        Verb::Fetch => Some(include_str!("scripts/fetch.applescript")),
        Verb::Newest => Some(include_str!("scripts/newest.applescript")),
        Verb::Mails => Some(include_str!("scripts/mails.applescript")),
        Verb::Open => Some(include_str!("scripts/open.applescript")),
        Verb::Draft => Some(include_str!("scripts/draft.applescript")),
    }
}

pub fn args_of(verb: Verb) -> std::ops::RangeInclusive<usize> {
    match verb {
        Verb::State | Verb::Alive => 0..=0,
        Verb::Accounts | Verb::Fetch => 1..=1,
        Verb::Boxes => 2..=2,
        Verb::Newest => 4..=4,
        Verb::Mails => 6..=60,
        Verb::Open => 6..=6,
        Verb::Draft => 9..=9,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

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

    #[test]
    fn no_script_can_send_move_flag_or_remove_a_mail() {
        let never = [
            "send",
            "delete",
            "move",
            "duplicate",
            "bounce",
            "redirect",
            "forward",
            "quit",
            "synchronize",
            "import",
            "shell",
            "load",
            "run script",
        ];
        for verb in ALL {
            let text = script_of(verb).unwrap();
            let words: Vec<String> = text
                .split(|character: char| !character.is_alphanumeric())
                .map(str::to_lowercase)
                .collect();
            for word in never {
                let is_there = match word.contains(' ') {
                    true => text.to_lowercase().contains(word),
                    false => words.iter().any(|found| found == word),
                };
                assert!(!is_there, "{verb:?} {word}");
            }
            for state in [
                "read status of",
                "flagged status",
                "junk mail status",
                "deleted status",
            ] {
                assert!(!text.contains(state), "{verb:?} {state}");
            }
            let writes = ["make new", "save ", "set subject", "set content", "reply m"];
            let is_writing = writes.iter().any(|write| text.contains(write));
            assert_eq!(is_writing, verb == Verb::Draft, "{verb:?}");
            assert_eq!(text.matches("tell application").count(), 1, "{verb:?}");
            assert!(
                text.contains("tell application id \"com.apple.mail\""),
                "{verb:?}"
            );
        }
    }

    #[test]
    fn a_mail_of_its_own_is_made_only_when_nothing_is_answered() {
        let text = script_of(Verb::Draft).unwrap();
        let (alone, answering) = text
            .split_once("if answeredId is \"\" then")
            .and_then(|(_, rest)| rest.split_once("\t\t\telse\n"))
            .unwrap();
        assert!(alone.contains("make new outgoing message"));
        assert!(!answering.contains("make new"));
        assert!(answering.contains("if not my isOnePerson(reply to of m) then return \"other\""));
    }

    #[test]
    fn a_mailbox_is_told_with_every_folder_that_holds_it() {
        let text = script_of(Verb::Boxes).unwrap();
        assert!(text.contains("name of container of b"));
        assert!(text.contains("container of holder"));
        for role in ["every mailbox of inbox", "every mailbox of sent mailbox"] {
            assert!(text.contains(role), "{role}");
        }
    }

    #[test]
    fn a_mail_that_arrives_during_a_script_never_gives_its_place_to_another() {
        let newest = script_of(Verb::Newest).unwrap();
        assert!(newest.contains("set isSteady to idsAfter is allIds"));
        let draft = script_of(Verb::Draft).unwrap();
        let (before, _) = draft.split_once("set answer to reply m").unwrap();
        assert!(before.contains("(message id of m) is not answeredId then return \"gone\""));
        let (unnamed, _) = draft.split_once("set m to").unwrap();
        assert!(unnamed.contains("if wanted is 0 then return \"gone\""));
    }

    #[test]
    fn no_script_goes_on_after_mail_stopped_answering() {
        for verb in ALL {
            let text = script_of(verb).unwrap();
            let lines: Vec<&str> = text.lines().map(str::trim).collect();
            let tries = lines.iter().filter(|line| **line == "try").count();
            let faults: Vec<usize> = (0..lines.len())
                .filter(|place| lines[*place] == "on error number problem")
                .collect();
            assert_eq!(tries, faults.len(), "{verb:?} hides an error");
            for place in faults {
                let is_told = lines[place + 1..]
                    .iter()
                    .take_while(|line| **line != "end try")
                    .any(|line| {
                        *line == "my stopIfLost(problem)"
                            || *line == "if problem is not -1728 then error number problem"
                            || *line
                                == "if problem is not -1719 and problem is not -1728 then error number problem"
                    });
                assert!(is_told, "{verb:?} line {place}");
            }
            assert!(tries == 0 || text.contains("problem is in {-1712, "));
        }
    }

    #[test]
    fn the_fetch_names_one_account_and_never_shows_mail() {
        let text = script_of(Verb::Fetch).unwrap();
        let (before, sent) = text.split_once("ignoring application responses\n").unwrap();
        assert!(before.contains("set wanted to account id (item 1 of argv)\n"));
        let (sent, _) = sent.split_once("end ignoring").unwrap();
        assert_eq!(sent.trim(), "check for new mail for wanted");
        let closed = "if application id \"com.apple.mail\" is not running then error number -600";
        assert_eq!(text.lines().nth(1).unwrap().trim(), closed);
        assert_eq!(text.matches("check for new mail").count(), 1);
        for verb in ALL {
            let text = script_of(verb).unwrap();
            assert!(!text.contains("activate"), "{verb:?}");
            assert!(!text.contains("launch"), "{verb:?}");
            assert_eq!(
                text.contains("check for new mail"),
                verb == Verb::Fetch,
                "{verb:?}"
            );
        }
    }

    #[test]
    fn a_list_never_asks_mail_to_draw_the_text() {
        assert!(!script_of(Verb::Mails).unwrap().contains("content of"));
        assert!(script_of(Verb::State).is_none());
    }
}
