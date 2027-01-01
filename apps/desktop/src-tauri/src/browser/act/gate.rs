use super::cover::{under_cover, CoverParams, Covered};
use super::facts::{Control, PageFacts, Verb};
use super::files::{message_of, FileRefusal};
use super::never::{never, Never, NeverParams};
use super::rule::{is_long_typing, needs_ask, unasked_chars, AskParams, Typing};
use super::sign_in::is_sign_in_page;
use super::text::{
    checked_text, has_mask, is_blank, is_cut, is_masked, TextRefusal, TypedText, IN_PLACE_OF_ALL,
};
use super::wire::AskCause;
use crate::browser::lend::TabLend;
use crate::browser::registry::TabState;
use crate::query_bridge::protocol::{BridgeError, ACT_REFUSED, ASK_PENDING, AWAY, TAB_ASLEEP};

#[derive(Debug, PartialEq, Eq)]
pub(crate) enum Refusal {
    NotLent,
    ActOff,
    Asleep,
    SiteLeft,
    WentAway,
    Unreadable,
    Busy,
    SignIn,
    Gone,
    Never(Never),
    Text(TextRefusal),
    NoText,
    HoldsText,
    Masked,
    NoEnd,
    NoOption,
    NotTypable,
    WrongFormat,
    NotChoosable,
    Changed,
    Moved,
    TurnEnded,
    FocusMoved,
    PageDidNotAnswer,
    NoAnswer,
    File(FileRefusal),
    NoFileField(Vec<String>),
    NoChooser,
    OtherSite(String),
    OpensChooser,
}

pub(crate) struct EarlyInput<'a> {
    pub(crate) lend: Option<&'a TabLend>,
    pub(crate) session_id: &'a str,
    pub(crate) state: Option<TabState>,
    pub(crate) live_origin: Option<&'a str>,
}

pub(crate) fn early(
    EarlyInput {
        lend,
        session_id,
        state,
        live_origin,
    }: EarlyInput<'_>,
) -> Result<(), Refusal> {
    let lend = lend
        .filter(|lend| lend.session_id == session_id)
        .ok_or(Refusal::NotLent)?;
    if !lend.act.can_act {
        return Err(Refusal::ActOff);
    }
    match state {
        Some(TabState::Live) => {}
        Some(TabState::Asleep) => return Err(Refusal::Asleep),
        Some(TabState::Closed) | None => return Err(Refusal::NotLent),
    }
    if lend.act.is_away {
        return Err(Refusal::SiteLeft);
    }
    match live_origin {
        None => return Err(Refusal::Unreadable),
        Some(origin) if origin != lend.origin => return Err(Refusal::SiteLeft),
        Some(_) => {}
    }
    Ok(())
}

pub(crate) fn idle(lend: &TabLend) -> Result<(), Refusal> {
    match lend.is_asking() {
        true => Err(Refusal::Busy),
        false => Ok(()),
    }
}

pub(crate) struct JudgeInput<'a> {
    pub(crate) page: &'a PageFacts,
    pub(crate) control: Option<&'a Control>,
    pub(crate) verb: Verb,
    pub(crate) origin: &'a str,
    pub(crate) text: Option<&'a str>,
    pub(crate) option: Option<&'a str>,
    pub(crate) to: Option<&'a str>,
    pub(crate) typed_before: usize,
    pub(crate) is_covered: bool,
    pub(crate) is_passkey_busy: bool,
}

#[derive(Debug, PartialEq, Eq)]
pub(crate) struct Judged {
    pub(crate) is_ask: bool,
    pub(crate) text: Option<String>,
    pub(crate) unasked: usize,
    pub(crate) because: Option<AskCause>,
    pub(crate) is_page_read: bool,
}

pub(super) fn is_in_a_sign_in(control: &Control) -> bool {
    control
        .frames
        .iter()
        .any(|address| is_sign_in_page(address, false))
}

pub(crate) fn judge(
    JudgeInput {
        page,
        control,
        verb,
        origin,
        text,
        option,
        to,
        typed_before,
        is_covered,
        is_passkey_busy,
    }: JudgeInput<'_>,
) -> Result<Judged, Refusal> {
    if is_sign_in_page(&page.url, page.has_password) || control.is_some_and(is_in_a_sign_in) {
        return Err(Refusal::SignIn);
    }
    let Some(control) = control else {
        return match verb {
            Verb::Scroll => Ok(Judged {
                is_ask: false,
                text: None,
                unasked: 0,
                because: None,
                is_page_read: false,
            }),
            _ => Err(Refusal::Gone),
        };
    };
    if let Some(blocked) = never(NeverParams {
        control,
        verb,
        origin,
        is_passkey_busy,
    }) {
        return Err(Refusal::Never(blocked));
    }
    let typed = match verb {
        Verb::Type => {
            let text = text.ok_or(Refusal::NoText)?;
            if !control.is_editable {
                return Err(Refusal::NotTypable);
            }
            let is_replacing = to == Some(IN_PLACE_OF_ALL);
            let is_empty = control.holds == 0 && !control.holds_more;
            if is_blank(text) && (!is_replacing || is_empty) {
                return Err(Refusal::NoText);
            }
            if !is_empty && to.is_none() {
                return Err(Refusal::HoldsText);
            }
            if is_replacing && has_mask(text) && is_masked(&control.whole) {
                return Err(Refusal::Masked);
            }
            match is_blank(text) {
                true => Some(String::new()),
                false => Some(
                    checked_text(TypedText {
                        text,
                        is_multiline: control.is_multiline,
                        is_covered,
                    })
                    .map_err(Refusal::Text)?,
                ),
            }
        }
        _ => None,
    };
    if verb == Verb::Choose && option.is_none_or(|option| option.trim().is_empty()) {
        return Err(Refusal::NoOption);
    }
    if verb == Verb::Choose && control.tag != "select" {
        return Err(Refusal::NotChoosable);
    }
    let written = typed.as_deref().unwrap_or_default();
    let is_clearing = verb == Verb::Type && is_blank(written);
    let is_losing_more = verb == Verb::Type
        && to == Some(IN_PLACE_OF_ALL)
        && (control.holds_more
            || is_masked(&control.whole)
            || is_cut(&control.whole, control.holds, true));
    let own = match is_covered {
        true => under_cover(CoverParams {
            control,
            verb,
            lang: &page.lang,
            address: &page.url,
        }),
        false => Covered {
            is_ask: is_clearing
                || needs_ask(AskParams {
                    control,
                    verb,
                    origin,
                    lang: &page.lang,
                })
                || is_long_typing(Typing {
                    control,
                    text: written,
                    typed_before,
                }),
            ..Covered::default()
        },
    };
    let is_ask = own.is_ask || is_losing_more;
    Ok(Judged {
        is_ask,
        unasked: unasked_chars(control, written),
        text: typed,
        because: own.because,
        is_page_read: own.is_page_read,
    })
}

pub(crate) fn error_of(refusal: &Refusal) -> BridgeError {
    match refusal {
        Refusal::NotLent => crate::browser::lend_read::not_lent(),
        Refusal::SiteLeft => crate::browser::lend_read::away(),
        Refusal::WentAway => BridgeError::coded(
            AWAY,
            "the act went through and the tab left the site it was lent for, so nothing is read until it is back. Do not repeat the act.",
        ),
        Refusal::Asleep => BridgeError::coded(
            TAB_ASLEEP,
            "this tab is asleep. Ask the user to bring it back to the pane, then try again.",
        ),
        Refusal::Busy => BridgeError::coded(
            ASK_PENDING,
            "an ask is waiting on this tab. Run wait with its id, and do not repeat the act.",
        ),
        Refusal::File(refused) => BridgeError::coded(ACT_REFUSED, message_of(refused)),
        Refusal::NoFileField(refs) => BridgeError::coded(ACT_REFUSED, no_file_field(refs)),
        Refusal::OtherSite(site) => BridgeError::coded(ACT_REFUSED, other_site(site)),
        other => BridgeError::coded(ACT_REFUSED, refusal_message(other)),
    }
}

fn other_site(site: &str) -> String {
    let named = match site.is_empty() {
        true => "another site".to_string(),
        false => format!("another site, {site}"),
    };
    format!(
        "that control opened a file field of {named}, so no file was handed over. Only the user can give a file to it: tell them."
    )
}

fn no_file_field(refs: &[String]) -> String {
    match refs.is_empty() {
        true => "that control takes no file, and this page shows no file field.".to_string(),
        false => format!(
            "that control is not one file field. The file fields of this page: {}. Attach to one of them.",
            refs.join(", ")
        ),
    }
}

fn refusal_message(refusal: &Refusal) -> &'static str {
    match refusal {
        Refusal::ActOff => {
            "this tab is lent to read only, so nothing can click or type in it. Read it, and say in your report that it was lent to read only."
        }
        Refusal::Unreadable => "the tab did not answer. Try again in a moment.",
        Refusal::SignIn => {
            "this is a sign in page, and nothing acts on it. The user signs in, then you continue."
        }
        Refusal::Gone => "that control is gone. Run controls again.",
        Refusal::Never(Never::Secret) => {
            "a password, card or one time code field is never touched."
        }
        Refusal::Never(Never::FileInput) => "a file input is never clicked or typed in. Use attach to put a file of this session into it.",
        Refusal::Never(Never::LeavesOrigin) => {
            "a link or a form to another site, a new tab and a download are never followed."
        }
        Refusal::Never(Never::Passkey) => "a passkey request is never answered.",
        Refusal::Never(Never::Disabled) => "that control is disabled.",
        Refusal::Never(Never::Covered) => "that control is covered by something else. Scroll or close what covers it.",
        Refusal::Text(TextRefusal::TooLong) => {
            "that text is too long for one go. Type it in parts, each one after the first with --add."
        }
        Refusal::Text(TextRefusal::Secret) => {
            "that text looks like a secret, so it was not typed. Never type keys, tokens or passwords."
        }
        Refusal::Text(TextRefusal::NotOneLine) => "that field takes a single line.",
        Refusal::NoText => {
            "there is nothing to type. To empty a field on purpose use --replace with an empty text, and the user is asked. To see all a field holds run controls with --ref."
        }
        Refusal::HoldsText => {
            "that field already holds text or a picture, so nothing was typed. Read it all with controls --ref. Then use --add to write after it, or --replace to write in place of all of it."
        }
        Refusal::Masked => {
            "that field holds something that looks like a secret, shown to you as ***. Writing *** back would lose it, so nothing was typed. Use --add to write after it."
        }
        Refusal::NoEnd => {
            "that field takes no text after what it holds, so nothing was typed. Read it and use --replace with the whole new text."
        }
        Refusal::NoOption => "choose needs --option.",
        Refusal::OpensChooser => {
            "that button opens a file chooser, so no file was chosen. Run attach with this ref and the files."
        }
        Refusal::NotTypable => "that control does not take text.",
        Refusal::WrongFormat => {
            "that field takes a date or a time only: 2027-01-31, 09:30, 2027-01-31T09:30, 2027-01 or 2027-W05."
        }
        Refusal::NotChoosable => "that control is not a select. Click it, then click an option.",
        Refusal::Changed => {
            "the page changed before the act was finished, so it was stopped. Run controls and look before you repeat it."
        }
        Refusal::Moved => {
            "the page moved on before the act, so nothing was done. Run controls again."
        }
        Refusal::TurnEnded => "the turn that asked is over, so nothing was done.",
        Refusal::FocusMoved => {
            "the page took the focus away, so nothing was typed. Run controls again."
        }
        Refusal::PageDidNotAnswer => "The page was slow, look again before you repeat it.",
        Refusal::NoAnswer => {
            "the page gave no answer, so the act may have gone through. Look at the page before you repeat it."
        }
        Refusal::NoChooser => {
            "that control was pressed and opened no file field, so no file was handed over. Run controls: if a menu opened, attach to its entry for files."
        }
        Refusal::NotLent
        | Refusal::SiteLeft
        | Refusal::WentAway
        | Refusal::Asleep
        | Refusal::File(_)
        | Refusal::NoFileField(_)
        | Refusal::OtherSite(_)
        | Refusal::Busy => "refused.",
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::browser::act::stillness::Stillness;
    use crate::browser::act::wire::ActView;
    use crate::query_bridge::protocol::NOT_LENT;

    const ORIGIN: &str = "https://acme.test";

    fn lend(can_act: bool) -> TabLend {
        TabLend {
            tab_id: "t1".into(),
            session_id: "s1".into(),
            origin: ORIGIN.into(),
            lent_at: 1,
            generation: 1,
            last_read: None,
            act: ActView {
                can_act,
                ..ActView::fresh()
            },
            pending: None,
            typed: 0,
            stillness: Stillness::default(),
            is_covered: false,
        }
    }

    fn early_of(
        lend: Option<&TabLend>,
        state: Option<TabState>,
        live: Option<&str>,
    ) -> Result<(), Refusal> {
        early(EarlyInput {
            lend,
            session_id: "s1",
            state,
            live_origin: live,
        })
    }

    #[test]
    fn passes_a_lent_live_tab_with_the_right_on_its_own_site() {
        let held = lend(true);
        assert_eq!(
            early_of(Some(&held), Some(TabState::Live), Some(ORIGIN)),
            Ok(())
        );
    }

    #[test]
    fn checks_the_lend_before_the_right_before_the_tab_before_the_site() {
        let off = lend(false);
        let on = lend(true);
        assert_eq!(
            early_of(None, Some(TabState::Closed), Some("https://other.test")),
            Err(Refusal::NotLent)
        );
        assert_eq!(
            early_of(
                Some(&off),
                Some(TabState::Asleep),
                Some("https://other.test")
            ),
            Err(Refusal::ActOff)
        );
        assert_eq!(
            early_of(
                Some(&on),
                Some(TabState::Asleep),
                Some("https://other.test")
            ),
            Err(Refusal::Asleep)
        );
        assert_eq!(
            early_of(Some(&on), Some(TabState::Live), Some("https://other.test")),
            Err(Refusal::SiteLeft)
        );
        assert_eq!(
            early_of(Some(&on), Some(TabState::Live), None),
            Err(Refusal::Unreadable)
        );
    }

    #[test]
    fn an_away_lend_refuses_even_when_the_live_address_is_the_site() {
        let mut away = lend(true);
        away.act.is_away = true;
        assert_eq!(
            early_of(Some(&away), Some(TabState::Live), Some(ORIGIN)),
            Err(Refusal::SiteLeft)
        );
    }

    #[test]
    fn refuses_a_lend_of_another_session_a_closed_tab_and_an_unknown_one() {
        let held = lend(true);
        let other = early(EarlyInput {
            lend: Some(&held),
            session_id: "s2",
            state: Some(TabState::Live),
            live_origin: Some(ORIGIN),
        });
        assert_eq!(other, Err(Refusal::NotLent));
        assert_eq!(
            early_of(Some(&held), Some(TabState::Closed), Some(ORIGIN)),
            Err(Refusal::NotLent)
        );
        assert_eq!(
            early_of(Some(&held), None, Some(ORIGIN)),
            Err(Refusal::NotLent)
        );
    }

    #[test]
    fn refuses_a_second_act_while_an_ask_waits_once_the_tab_checks_pass() {
        use crate::browser::act::desk::{Opened, Planned};
        use crate::browser::act::step::read_step;
        use crate::browser::act::wire::Ask;
        let mut held = lend(true);
        held.desk()
            .open(Opened {
                ask: Ask {
                    id: "a1".into(),
                    kind: Verb::Click,
                    label: "Send".into(),
                    text: None,
                    asked_at: 1,
                    also: None,
                    to: None,
                    fields: vec![],
                    more_fields: 0,
                    is_replacing: false,
                    because: None,
                },
                planned: Planned {
                    generation: 1,
                    turn: None,
                    verb: Verb::Click,
                    reference: "e1".into(),
                    bound: String::new(),
                    text: None,
                    unasked: 0,
                    option: None,
                    to: None,
                    label: "Send".into(),
                    run_id: None,
                    step: read_step("st-1".into(), 1),
                    is_save: false,
                    is_covered: false,
                    is_page_read: false,
                    files: None,
                },
            })
            .expect("opens");

        assert_eq!(
            early_of(Some(&held), Some(TabState::Live), Some(ORIGIN)),
            Ok(())
        );
        assert_eq!(idle(&held), Err(Refusal::Busy));
        assert_eq!(idle(&lend(true)), Ok(()));
        assert_eq!(error_of(&Refusal::Busy).code.as_deref(), Some(ASK_PENDING));
    }

    fn page(url: &str, has_password: bool) -> PageFacts {
        PageFacts {
            url: url.into(),
            title: "Orders".into(),
            has_password,
            ..PageFacts::default()
        }
    }

    fn button(name: &str) -> Control {
        Control {
            tag: "button".into(),
            name: name.into(),
            ..Control::default()
        }
    }

    fn judged(
        page: &PageFacts,
        control: Option<&Control>,
        verb: Verb,
        text: Option<&str>,
    ) -> Result<Judged, Refusal> {
        judge(JudgeInput {
            page,
            control,
            verb,
            origin: ORIGIN,
            text,
            option: None,
            to: None,
            typed_before: 0,
            is_covered: false,
            is_passkey_busy: false,
        })
    }

    #[test]
    fn checks_the_sign_in_page_before_the_element_before_the_never_list_before_the_text() {
        let mut secret = Control {
            tag: "input".into(),
            kind: "password".into(),
            is_editable: true,
            name: "Password".into(),
            ..Control::default()
        };
        let sign_in = page("https://acme.test/login", true);
        let plain = page("https://acme.test/orders", false);
        let leak = Some("password: hunter2hunter2");

        assert_eq!(
            judged(&sign_in, None, Verb::Type, leak),
            Err(Refusal::SignIn)
        );
        assert_eq!(judged(&plain, None, Verb::Type, leak), Err(Refusal::Gone));
        assert_eq!(
            judged(&plain, Some(&secret), Verb::Type, leak),
            Err(Refusal::Never(Never::Secret))
        );
        secret.kind = "text".into();
        secret.name = "Comment".into();
        assert_eq!(
            judged(&plain, Some(&secret), Verb::Type, leak),
            Err(Refusal::Text(TextRefusal::Secret))
        );
    }

    #[test]
    fn checks_the_text_before_it_asks() {
        let area = Control {
            tag: "textarea".into(),
            name: "Comment".into(),
            is_editable: true,
            is_multiline: true,
            ..Control::default()
        };
        let plain = page("https://acme.test/orders", false);

        let ok = judged(&plain, Some(&area), Verb::Type, Some("Looks good")).expect("judged");

        assert!(ok.is_ask);
        assert_eq!(ok.text.as_deref(), Some("Looks good"));
        assert_eq!(
            judged(&plain, Some(&area), Verb::Type, None),
            Err(Refusal::NoText)
        );
    }

    #[test]
    fn a_visible_password_field_or_a_sign_in_host_stops_every_verb() {
        let control = button("Open filters");
        for verb in [Verb::Click, Verb::Enter, Verb::Scroll] {
            assert_eq!(
                judged(
                    &page("https://acme.test/", true),
                    Some(&control),
                    verb,
                    None
                ),
                Err(Refusal::SignIn)
            );
            assert_eq!(
                judged(
                    &page("https://accounts.google.com/signin", false),
                    Some(&control),
                    verb,
                    None
                ),
                Err(Refusal::SignIn)
            );
        }
    }

    #[test]
    fn scroll_needs_no_element_and_never_asks() {
        let plain = page("https://acme.test/orders", false);

        assert_eq!(
            judged(&plain, None, Verb::Scroll, None),
            Ok(Judged {
                is_ask: false,
                text: None,
                unasked: 0,
                because: None,
                is_page_read: false,
            })
        );
    }

    #[test]
    fn choose_needs_an_option_and_a_select() {
        let plain = page("https://acme.test/orders", false);
        let select = Control {
            tag: "select".into(),
            name: "Status".into(),
            ..Control::default()
        };
        let none = judge(JudgeInput {
            page: &plain,
            control: Some(&select),
            verb: Verb::Choose,
            origin: ORIGIN,
            text: None,
            option: None,
            to: None,
            typed_before: 0,
            is_covered: false,
            is_passkey_busy: false,
        });
        let wrong = judge(JudgeInput {
            page: &plain,
            control: Some(&button("Status")),
            verb: Verb::Choose,
            origin: ORIGIN,
            text: None,
            option: Some("Paid"),
            to: None,
            typed_before: 0,
            is_covered: false,
            is_passkey_busy: false,
        });
        assert_eq!(none, Err(Refusal::NoOption));
        assert_eq!(wrong, Err(Refusal::NotChoosable));
    }

    #[test]
    fn answers_a_refusal_with_a_code_an_agent_can_act_on() {
        assert_eq!(error_of(&Refusal::NotLent).code.as_deref(), Some(NOT_LENT));
        assert_eq!(error_of(&Refusal::SiteLeft).code.as_deref(), Some(AWAY));
        assert_eq!(error_of(&Refusal::WentAway).code.as_deref(), Some(AWAY));
        assert_eq!(error_of(&Refusal::Asleep).code.as_deref(), Some(TAB_ASLEEP));
        for refusal in [
            Refusal::ActOff,
            Refusal::SignIn,
            Refusal::Gone,
            Refusal::Never(Never::Covered),
            Refusal::Text(TextRefusal::Secret),
        ] {
            assert_eq!(error_of(&refusal).code.as_deref(), Some(ACT_REFUSED));
        }
    }
}
