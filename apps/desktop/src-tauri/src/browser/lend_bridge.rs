use tauri::{AppHandle, Manager, Runtime};

use super::act::stillness::print_of;
use super::act::{note_read, note_sign_in, wait_for_page, Look, ReadDone};
use super::console;
use super::guard::{self, AppOrigins};
use super::lend::{announce_ends, announce_read, LendWhat, TabLend};
use super::lend_read::{
    self, ConsoleParams, ConsoleSource, LentConsole, LentPage, LentTab, PageParams, Target,
};
use super::page_read::PageSource;
use super::reason::{self, CONSOLE_UNAVAILABLE, PAGE_TEXT_UNAVAILABLE};
use super::registry::{BrowserRegistry, ReadNote};
use crate::platform::{web_text, web_url};
use crate::query_bridge::protocol::BridgeError;
use crate::util::now_ms;

const MAX_LOGGED_CHARS: usize = 64;

pub(crate) struct ReadCall<'a> {
    pub(crate) session_id: &'a str,
    pub(crate) tab_id: &'a str,
    pub(crate) role: &'a str,
    pub(crate) run_id: Option<&'a str>,
}

pub(crate) struct ConsoleCall<'a> {
    pub(crate) read: ReadCall<'a>,
    pub(crate) since: Option<&'a str>,
}

pub(crate) fn loggable(value: &str) -> String {
    let kept: String = value
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_'))
        .take(MAX_LOGGED_CHARS)
        .collect();
    match kept.is_empty() {
        true => "-".to_string(),
        false => kept,
    }
}

pub(crate) fn read_line(call: &ReadCall<'_>, origin: &str, chars: usize) -> String {
    format!(
        "[browser] lend_read run={} session={} tab={} origin={} chars={chars}",
        loggable(call.run_id.unwrap_or_default()),
        loggable(call.session_id),
        loggable(call.tab_id),
        origin
            .chars()
            .take(MAX_LOGGED_CHARS * 2)
            .collect::<String>()
            .replace(char::is_whitespace, ""),
    )
}

pub(crate) fn tabs<R: Runtime>(app: &AppHandle<R>, session_id: &str) -> Vec<LentTab> {
    lend_read::lent_tabs(&app.state::<BrowserRegistry>(), session_id)
}

struct Finish<'a, R: Runtime> {
    app: &'a AppHandle<R>,
    call: &'a ReadCall<'a>,
    lend: &'a TabLend,
    what: LendWhat,
    chars: usize,
    look: Option<Look<'a>>,
}

fn finish<R: Runtime>(
    Finish {
        app,
        call,
        lend,
        what,
        chars,
        look,
    }: Finish<'_, R>,
) -> Result<Option<String>, BridgeError> {
    let registry = app.state::<BrowserRegistry>();
    let noted = registry
        .note_lend_read(ReadNote {
            tab_id: call.tab_id,
            session_id: call.session_id,
            what,
            role: call.role,
            generation: lend.generation,
            now_ms: now_ms(),
        })
        .ok_or_else(lend_read::not_lent)?;
    announce_read(app, Some(noted));
    let next = note_read(
        app,
        ReadDone {
            session_id: call.session_id,
            tab_id: call.tab_id,
            role: call.role,
            run_id: call.run_id,
            look,
        },
    );
    log::info!("{}", read_line(call, &lend.origin, chars));
    Ok(next)
}

pub(crate) fn page<R: Runtime>(
    app: &AppHandle<R>,
    call: &ReadCall<'_>,
) -> Result<LentPage, BridgeError> {
    wait_for_page(app, call.tab_id);
    let registry = app.state::<BrowserRegistry>();
    let origins = AppOrigins::of_app(app);
    let webview = app.get_webview(&guard::label_of(call.tab_id));
    let read = lend_read::read_page(PageParams {
        target: Target {
            registry: &registry,
            origins: &origins,
            session_id: call.session_id,
            tab_id: call.tab_id,
        },
        source: PageSource {
            live_url: || webview.as_ref().and_then(web_url::live_url_of),
            page_text: || match &webview {
                Some(tab) => web_text::read_page_text(tab, PAGE_TEXT_UNAVAILABLE),
                None => Err(reason::failed(PAGE_TEXT_UNAVAILABLE)),
            },
        },
        note_sign_in: &|lend, is_at_sign_in| note_sign_in(app, lend, is_at_sign_in),
    });
    announce_ends(app);
    let mut lent = read?;
    lent.body.next = finish(Finish {
        app,
        call,
        lend: &lent.lend,
        what: LendWhat::Page,
        chars: lent.body.text.chars().count(),
        look: Some(Look {
            kind: "page",
            print: print_of(&lent.body.text),
        }),
    })?;
    Ok(lent.body)
}

pub(crate) fn console<R: Runtime>(
    app: &AppHandle<R>,
    ConsoleCall { read: call, since }: ConsoleCall<'_>,
) -> Result<LentConsole, BridgeError> {
    let registry = app.state::<BrowserRegistry>();
    let origins = AppOrigins::of_app(app);
    let webview = app.get_webview(&guard::label_of(call.tab_id));
    let read = lend_read::read_console(ConsoleParams {
        target: Target {
            registry: &registry,
            origins: &origins,
            session_id: call.session_id,
            tab_id: call.tab_id,
        },
        since,
        source: ConsoleSource {
            live_url: || webview.as_ref().and_then(web_url::live_url_of),
            console: |cursor| match &webview {
                Some(tab) => console::read_console(tab, cursor),
                None => Err(reason::failed(CONSOLE_UNAVAILABLE)),
            },
            page: &|| match &webview {
                Some(tab) => web_text::read_page_text(tab, PAGE_TEXT_UNAVAILABLE),
                None => Err(reason::failed(PAGE_TEXT_UNAVAILABLE)),
            },
        },
        note_sign_in: &|lend, is_at_sign_in| note_sign_in(app, lend, is_at_sign_in),
    });
    announce_ends(app);
    let lent = read?;
    finish(Finish {
        app,
        call: &call,
        lend: &lent.lend,
        what: LendWhat::Console,
        chars: lent.body.text.chars().count(),
        look: None,
    })?;
    Ok(lent.body)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn logs_the_run_session_tab_origin_and_size_of_a_read_and_no_text() {
        let call = ReadCall {
            session_id: "harborline",
            tab_id: "0f1e",
            role: "scout",
            run_id: Some("run-7"),
        };

        assert_eq!(
            read_line(&call, "https://acme.test", 1_204),
            "[browser] lend_read run=run-7 session=harborline tab=0f1e origin=https://acme.test chars=1204"
        );
    }

    #[test]
    fn keeps_a_forged_run_id_from_adding_log_lines() {
        let call = ReadCall {
            session_id: "harborline",
            tab_id: "0f1e",
            role: "scout",
            run_id: Some("run\n[browser] lend_read password=hunter2"),
        };

        let line = read_line(&call, "https://acme.test", 3);

        assert_eq!(line.lines().count(), 1);
        assert!(line.contains("run=runbrowserlend_readpasswordhunter2 session="));
        assert!(!line.contains("password="));
    }

    #[test]
    fn names_a_run_that_is_absent_with_a_dash() {
        let call = ReadCall {
            session_id: "harborline",
            tab_id: "0f1e",
            role: "scout",
            run_id: None,
        };

        assert!(read_line(&call, "", 0).contains("run=- "));
    }
}
