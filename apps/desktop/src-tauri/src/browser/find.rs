use std::sync::mpsc;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{Runtime, Webview};

use super::reason::{self, FIND_UNAVAILABLE, NEEDLE_TOO_LONG};
use crate::util::MessageError;

pub(crate) const MAX_NEEDLE_CHARS: usize = 200;

const FIND_TIMEOUT: Duration = Duration::from_secs(1);
const CLEAR_SCRIPT: &str =
    "(function(){try{window.getSelection().removeAllRanges()}catch(e){}return{f:false,c:0,i:null}})()";
const COUNT_BODY: &str =
    "var s=window.getSelection();var r=s&&s.rangeCount>0?s.getRangeAt(0):null;var w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);var t='',a=-1,x,p;while((x=w.nextNode())){p=x.parentElement;if(p&&/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(p.tagName)){continue}if(r&&x===r.startContainer){a=t.length+r.startOffset}t+=x.nodeValue}var h=t.toLowerCase(),q=n.toLowerCase(),c=0,i=null,k=h.indexOf(q);while(k!==-1){if(a>=0&&i===null&&k>=a){i=c}c+=1;k=h.indexOf(q,k+q.length)}return{f:true,c:c,i:i}";

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct FindOutcome {
    pub(crate) is_found: bool,
    pub(crate) count: u32,
    pub(crate) index: Option<u32>,
}

#[derive(Deserialize)]
struct PageAnswer {
    f: bool,
    c: u32,
    i: Option<u32>,
}

pub(crate) fn find_script(needle: &str, is_backwards: bool) -> String {
    let quoted = serde_json::to_string(needle).unwrap_or_else(|_| String::from("\"\""));
    format!(
        "(function(n,b){{try{{if(window.find(n,false,b,true,false,false,false)!==true){{return{{f:false,c:0,i:null}}}}{COUNT_BODY}}}catch(e){{return{{f:false,c:0,i:null}}}}}})({quoted},{is_backwards})"
    )
}

fn script_of(needle: &str, is_backwards: bool) -> String {
    if needle.is_empty() {
        return CLEAR_SCRIPT.to_string();
    }
    find_script(needle, is_backwards)
}

pub(crate) fn outcome_of(raw: &str) -> Option<FindOutcome> {
    let answer: PageAnswer = serde_json::from_str(raw.trim()).ok()?;
    Some(FindOutcome {
        is_found: answer.f,
        count: answer.c,
        index: answer.i,
    })
}

pub(crate) fn find_in_page<R: Runtime>(
    webview: &Webview<R>,
    needle: &str,
    is_backwards: bool,
) -> Result<FindOutcome, MessageError> {
    if needle.chars().count() > MAX_NEEDLE_CHARS {
        return Err(reason::refused(NEEDLE_TOO_LONG));
    }
    let (sender, receiver) = mpsc::channel();
    webview
        .eval_with_callback(script_of(needle, is_backwards), move |raw| {
            let _ = sender.send(raw);
        })
        .map_err(|error| MessageError::Failed(error.to_string()))?;
    receiver
        .recv_timeout(FIND_TIMEOUT)
        .ok()
        .and_then(|raw| outcome_of(&raw))
        .ok_or_else(|| reason::failed(FIND_UNAVAILABLE))
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::util::wire_shape::assert_wire_value;

    #[test]
    fn wire_shape_find_outcome() {
        assert_wire_value(
            &FindOutcome {
                is_found: true,
                count: 6,
                index: Some(1),
            },
            json!({ "isFound": true, "count": 6, "index": 1 }),
        );
    }

    #[test]
    fn wire_shape_find_outcome_without_a_position() {
        assert_wire_value(
            &FindOutcome {
                is_found: true,
                count: 2,
                index: None,
            },
            json!({ "isFound": true, "count": 2, "index": null }),
        );
    }

    #[test]
    fn searches_forward_and_wraps_around() {
        let script = find_script("retry", false);

        assert!(script.contains("window.find(n,false,b,true,false,false,false)"));
        assert!(script.ends_with("(\"retry\",false)"));
    }

    #[test]
    fn searches_backward_for_the_previous_match() {
        assert!(find_script("retry", true).ends_with("(\"retry\",true)"));
    }

    #[test]
    fn counts_the_matches_in_the_visible_text_of_the_page() {
        let script = find_script("retry", false);

        assert!(script.contains("document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)"));
        assert!(script.contains("SCRIPT|STYLE|NOSCRIPT|TEMPLATE"));
        assert!(script.contains("return{f:true,c:c,i:i}"));
    }

    #[test]
    fn quotes_a_needle_that_would_break_out_of_the_script() {
        let script = find_script("\");alert(1);(\"\n\\", false);

        assert!(script.ends_with(r#"("\");alert(1);(\"\n\\",false)"#));
    }

    #[test]
    fn reads_the_count_and_the_position_from_the_page_answer() {
        assert_eq!(
            outcome_of(r#"{"f":true,"c":6,"i":1}"#),
            Some(FindOutcome {
                is_found: true,
                count: 6,
                index: Some(1)
            })
        );
        assert_eq!(
            outcome_of(" {\"f\":false,\"c\":0,\"i\":null}\n"),
            Some(FindOutcome {
                is_found: false,
                count: 0,
                index: None
            })
        );
    }

    #[test]
    fn reads_no_outcome_from_an_answer_that_is_not_an_object() {
        assert_eq!(outcome_of("null"), None);
        assert_eq!(outcome_of(""), None);
        assert_eq!(outcome_of("true"), None);
        assert_eq!(outcome_of("\"true\""), None);
    }

    #[test]
    fn clears_the_selection_for_an_empty_needle_and_reports_nothing_found() {
        let script = script_of("", false);

        assert!(script.contains("removeAllRanges"));
        assert!(script.ends_with("return{f:false,c:0,i:null}})()"));
        assert!(!script.contains("window.find"));
    }
}
