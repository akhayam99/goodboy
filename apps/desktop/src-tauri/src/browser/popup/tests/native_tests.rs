mod gate_tests;
mod jobs_tests;
mod upload_site_tests;
mod upload_tests;
mod ways_tests;

use std::io::{BufRead, BufReader, Write};
use std::net::{TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use block2::RcBlock;
use objc2::runtime::{AnyObject, Bool};
use objc2::{class, msg_send, sel};
use tauri::test::{mock_context, noop_assets};
use tauri::{
    ActivationPolicy, AppHandle, Listener, Manager, RunEvent, Url, WebviewUrl,
    WebviewWindowBuilder, Window, Wry,
};

use crate::browser::act::acts::Actor;
use crate::browser::act::facts::Verb;
use crate::browser::act::files::Roots;
use crate::browser::act::folder::Folder;
use crate::browser::act::grant::{Grant, Picking};
use crate::browser::act::live::{self, ActCall as LiveAct, AnswerCall, ListCall};
use crate::browser::guard::label_of;
use crate::browser::host::{close_session, close_tab, open_tab, OpenTab, TabBounds};
use crate::browser::lend::{announce_ends, EndReason};
use crate::browser::lifecycle::{hide_tab, show_tab};
use crate::browser::page_keys::PageKeys;
use crate::browser::popup::{
    MAX_HIDDEN_POPUPS, POPUP_REFUSED_EVENT, TAB_ENDED_EVENT, TAB_OPENED_EVENT,
};
use crate::browser::profile::ProfileId;
use crate::browser::registry::{BrowserRegistry, SiteLend, TabFacts};
use crate::browser::site_answers::{LendStart, StartAs};
use crate::browser::BrowserProfiles;
use crate::platform::web_act::{run_act, ActCall};
use crate::query_bridge::protocol::BridgeError;
use crate::util::{lock_or_recover, now_ms, uuid_v4};

const PROBE_ENV: &str = "GOODBOY_POPUP_PROBE";
const PART_ENV: &str = "GOODBOY_POPUP_PART";
const CHILD_LIMIT: Duration = Duration::from_secs(170);
const STEP_LIMIT: Duration = Duration::from_secs(12);
const QUIET: Duration = Duration::from_millis(1200);
const OFF_SCREEN: f64 = -12_000.0;
const PANE: TabBounds = TabBounds {
    x: 0.0,
    y: 0.0,
    width: 640.0,
    height: 480.0,
};

type Heard = Arc<Mutex<Vec<(String, serde_json::Value)>>>;

const SITE: &str = r#"<!doctype html><title>Harborline</title>
<button id=go style="position:absolute;left:0;top:0;width:200px;height:60px">Continue with Cascadia</button>
<button id=blank>Blank first</button><button id=empty>Empty first</button><button id=alone>No opener</button>
<button id=late>Late</button><button id=bad>App address</button><button id=many>Many</button>
<a id=link target=_blank href="IDP/plain">Docs</a><a id=kept target=_blank rel=opener href="IDP/plain">Kept</a>
<iframe id=frame src="IDP/button" style="position:absolute;left:0;top:100px;width:300px;height:100px;border:0"></iframe>
<script>
window.got=[];window.w=null;window.wasClosed=null;
addEventListener('message',(e)=>{got.push([e.origin,e.data,e.source===w])});
const start=(url)=>{w=window.open(url,'signin','width=500,height=600');window.opened=w!==null;};
go.onclick=()=>{start('IDP/authorize')};
blank.onclick=()=>{start('about:blank');if(w){w.document.write('<p id=wait>Please wait</p>');w.marker=7;setTimeout(()=>{window.kept=[w.marker,w.document.getElementById('wait')?.textContent];w.location='IDP/authorize'},700)}};
empty.onclick=()=>{start('');if(w){w.marker=8;setTimeout(()=>{window.kept=[w.marker,''];w.location.href='IDP/authorize'},700)}};
alone.onclick=()=>{window.alone_=window.open('IDP/plain','_blank','noopener')};
late.onclick=()=>{};
bad.onclick=()=>{window.bad_=window.open('tauri://localhost/index.html')};
many.onclick=()=>{window.many_=(window.many_||[]);many_.push(window.open('IDP/plain','_blank')!==null)};
</script>"#;

const AUTHORIZE: &str = r#"<!doctype html><title>Cascadia sign in</title><p>Signed in as mock</p>
<script>window.hadOpener=window.opener!==null;setTimeout(()=>{location='SITE/finish_sso?state=1'},900)</script>"#;

const FINISH: &str = r#"<!doctype html><title>Finishing</title>
<script>document.cookie='session=harborline; path=/';
window.runs=(window.runs||0)+1;
if(window.opener){window.opener.postMessage({ok:true},'SITE');setTimeout(()=>window.close(),400)}</script>"#;

const BUTTON: &str = r#"<!doctype html><body style="margin:0"><button id=b style="width:300px;height:100px">Sign in</button>
<script>addEventListener('message',(e)=>parent.postMessage({frame:e.data},'*'));
b.onclick=()=>{window.w=window.open('IDP/reply','fromframe')}</script>"#;

const REPLY: &str = r#"<!doctype html><title>Reply</title>
<script>if(window.opener){window.opener.postMessage('from popup','*')}</script>"#;

const PLAIN: &str = "<!doctype html><title>Plain</title><p>plain</p>";

const AUTO: &str = r#"<!doctype html><title>Auto</title>
<script>window.result='waiting';setTimeout(()=>{window.result=window.open('IDP/plain')===null?'refused':'opened'},300)</script>"#;

const ORDERS: &str = r#"<!doctype html><html lang=en><title>Harborline orders</title>
<button id=more aria-expanded=false style="width:200px;height:40px">Show filters</button>
<label for=order>Find an order</label><input id=order type=search style="width:200px;height:30px">
<a id=next href="/order-42" style="display:block;width:200px;height:30px">Order 42</a>
<script>window.pressed=0;
more.onclick=()=>{pressed+=1;more.setAttribute('aria-expanded',String(pressed%2===1))}</script>"#;

const NOTES: &str = r#"<!doctype html><html lang=en><title>Harborline notes</title>
<form action="/notes" method=post><label for=about>Description</label>
<textarea id=about style="display:block;width:300px;height:80px">First line
Second line</textarea>
<div id=rich contenteditable=true role=textbox aria-label="Summary" style="width:300px;height:60px"><p>Old summary</p></div>
<div id=shot contenteditable=true role=textbox aria-label="Screenshot" style="width:300px;height:60px"><p><img alt="" width=20 height=20 src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></p></div>
<div id=blank contenteditable=true role=textbox aria-label="Reply" style="width:300px;height:60px"><p><br></p></div>
<label for=lines>Steps</label><textarea id=lines style="display:block;width:300px;height:60px">One
</textarea>
<label for=token>Setup</label><textarea id=token style="display:block;width:300px;height:60px">password: hunter2hunter2</textarea>
<label for=jump>Jump</label><input id=jump style="display:block;width:300px;height:30px" oninput="location.assign('/order-42')">
<label for=mail>Address</label><input id=mail type=email value="a@acme.test" style="display:block;width:300px;height:30px">
<button style="width:100px;height:30px">Save</button><div id=host></div></form>
<script>host.attachShadow({mode:'open'}).innerHTML='<form method=post><div contenteditable=true role=textbox aria-label="Inner reply" style="width:300px;height:40px"></div><button>Keep</button></form>'</script>"#;

const DRAFT: &str = r#"<!doctype html><html lang=en><title>Harborline draft</title>
<form id=draft><label for=about>Description</label>
<textarea id=about style="display:block;width:300px;height:80px">First line</textarea>
<button type=button id=look style="width:100px;height:30px">Preview</button>
<button style="width:140px;height:30px">Save changes</button></form>
<script>window.saved=[];window.looked=0;look.onclick=()=>{looked+=1};
draft.onsubmit=(e)=>{e.preventDefault();saved.push(about.value)}</script>"#;

const ORDER: &str = "<!doctype html><html lang=en><title>Order 42</title><p>Northwind</p>";

const ISSUES: &str = r#"<!doctype html><html lang=en><title>Acme issues</title>
<div id=app></div>
<script>window.made=[];
const size='style="display:block;width:200px;height:40px"';
const issue=()=>{app.innerHTML=`<div id=name contenteditable=true role=textbox aria-label="Issue title" ${size}></div><button id=create type=button ${size}>Create issue</button>`;
app.querySelector('#create').onclick=()=>{made.push(app.querySelector('#name').innerText)}};
app.innerHTML=`<a id=row href="/issue-7" ${size}>Issue 7</a>`;
app.querySelector('#row').onclick=(e)=>{e.preventDefault();history.pushState({},'','/issue-7');document.title='Issue 7';issue()}</script>"#;

const FILES: &str = r#"<!doctype html><html lang=en><title>Harborline files</title>
<form action="/files" method=post>
<label for=one>Statement</label><input type=file id=one style="display:block;width:300px;height:30px">
<label for=many>Pictures</label><input type=file id=many multiple accept="image/*" style="display:block;width:300px;height:30px">
<label for=hid style="display:block;width:200px;height:30px">Signed copy</label><input type=file id=hid style="display:none"></form>
<div id=zone class=dropzone aria-label="Drop files here" style="width:300px;height:60px">Drop</div>
<div id=note contenteditable=true role=textbox aria-label="Note" style="width:300px;height:60px"></div>
<script>window.got=[];
const keep=async(where,files)=>{for(const f of [...files]){const b=new Uint8Array(await f.arrayBuffer());
got.push([where,f.name,f.type,f.size,b[0],b[b.length-1]])}};
for(const e of [one,many,hid])e.onchange=()=>{keep(e.id,e.files)};
zone.ondragover=(e)=>e.preventDefault();zone.ondrop=(e)=>{e.preventDefault();keep('zone',e.dataTransfer.files)};
note.onpaste=(e)=>{e.preventDefault();keep('note',e.clipboardData.files)}</script>"#;

const REQUEST: &str = r#"<!doctype html><html lang=en><title>Request 42</title>
<header><a href="/orders">Orders</a><button type=button id=dots style="width:140px;height:30px">Delete request</button>
<select id=place aria-label="Place" style="width:140px;height:30px"><option>Team<option>attach<option>Public to all</select>
<label for=hid role=menuitem style="display:inline-block;width:140px;height:30px">Next step</label>
<button type=button id=hid style="width:140px;height:30px">Delete account</button>
<x-slotted style="display:inline-block">Erase rows</x-slotted></header>
<div id=app></div>
<script>window.kept='First line of the request.\n'+'It explains one thing at length. '.repeat(40);window.removed=0;window.uploads=0;
const at=(id)=>app.querySelector('#'+id);const size='style="display:block;width:200px;height:30px"';
dots.onclick=hid.onclick=()=>{removed+=1};
const slotted=document.querySelector('x-slotted').attachShadow({mode:'open'});
slotted.innerHTML='<button type=button style="width:140px;height:30px"><slot></slot></button>';
slotted.firstChild.onclick=()=>{removed+=1};
const show=()=>{app.innerHTML=`<p id=said style="white-space:pre-wrap"></p><button type=button id=edit ${size}>Edit description</button>`;
at('said').textContent=kept;at('edit').onclick=form};
const form=()=>{app.innerHTML=`<form id=change action="/request-42" method=post><label for=about>Description</label>
<textarea id=about name=about style="display:block;width:400px;height:120px"></textarea>
<label for=pics>Add pictures</label><input type=file id=pics multiple accept="image/*" ${size}>
<button type=button id=back ${size}>Cancel</button><button id=save ${size}>Save changes</button></form>`;
at('about').value=kept;at('back').onclick=show;
at('pics').onchange=(e)=>{for(const f of [...e.target.files]){uploads+=1;at('save').disabled=true;
setTimeout(()=>{at('about').value+=`\n![${f.name}](/uploads/${f.name})`;uploads-=1;at('save').disabled=uploads>0},400*uploads)}};
at('change').onsubmit=(e)=>{e.preventDefault();kept=at('about').value;show()}};
show()</script>"#;

const CLIPS: &str = r#"<!doctype html><html lang=en><title>Clips</title>
<div id=list><a href="/clip-1" title="Northwind in one minute">Northwind in one minute</a>
<a id=second href="/order-42" title="Delete old rows, pay less and send more: every trick of ledger-core">Delete old rows, pay less and send more: every trick of ledger-core</a></div>
<style>a{display:block;width:500px;height:40px}</style>
<script>second.onclick=(e)=>{e.preventDefault();history.pushState({},'','/order-42');document.title='Second clip'}</script>"#;

const NATIVE_CLOSE: &str = "<!doctype html><title>Alone</title><p>alone</p>";

fn body_of(path: &str) -> Option<(&'static str, &'static str)> {
    let path = path.split('?').next().unwrap_or(path);
    let found = match path {
        "/" => (SITE, ""),
        "/guarded" => (
            SITE,
            "Cross-Origin-Opener-Policy: same-origin-allow-popups\r\n",
        ),
        "/authorize" => (AUTHORIZE, "Set-Cookie: idp=1; Path=/\r\n"),
        "/authorize-coop" => (
            AUTHORIZE,
            "Cross-Origin-Opener-Policy: same-origin-allow-popups\r\n",
        ),
        "/finish_sso" => (FINISH, ""),
        "/button" => (BUTTON, ""),
        "/reply" => (REPLY, ""),
        "/plain" => (PLAIN, ""),
        "/auto" => (AUTO, ""),
        "/alone" => (NATIVE_CLOSE, ""),
        "/orders" => (ORDERS, ""),
        "/notes" => (NOTES, ""),
        "/draft" => (DRAFT, ""),
        "/order-42" => (ORDER, ""),
        "/issues" => (ISSUES, ""),
        "/files" => (FILES, ""),
        "/request-42" => (REQUEST, ""),
        "/clips" => (CLIPS, ""),
        _ => return None,
    };
    Some(found)
}

struct Sites {
    site: String,
    idp: String,
}

fn answer(stream: TcpStream, sites: &Sites) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
    let Ok(reading) = stream.try_clone() else {
        return;
    };
    let mut reader = BufReader::new(reading);
    let mut first = String::new();
    if reader.read_line(&mut first).is_err() {
        return;
    }
    let mut line = String::new();
    while reader.read_line(&mut line).is_ok_and(|read| read > 2) {
        line.clear();
    }
    let path = first.split_whitespace().nth(1).unwrap_or("/").to_string();
    let (status, extra, body) = match body_of(&path) {
        Some((body, extra)) => ("200 OK", extra, body),
        None => ("404 Not Found", "", ""),
    };
    let body = body.replace("IDP", &sites.idp).replace("SITE", &sites.site);
    let mut stream = stream;
    let _ = stream.write_all(
        format!(
            "HTTP/1.1 {status}\r\nContent-Type: text/html\r\n{extra}Content-Length: {}\r\nConnection: close\r\n\r\n{body}",
            body.len()
        )
        .as_bytes(),
    );
}

fn serve() -> Arc<Sites> {
    let site = TcpListener::bind("127.0.0.1:0").expect("site port");
    let idp = TcpListener::bind("127.0.0.1:0").expect("provider port");
    let port_of = |listener: &TcpListener| listener.local_addr().expect("address").port();
    let sites = Arc::new(Sites {
        site: format!("http://localhost:{}", port_of(&site)),
        idp: format!("http://127.0.0.1:{}", port_of(&idp)),
    });
    for listener in [site, idp] {
        let sites = Arc::clone(&sites);
        std::thread::spawn(move || {
            for stream in listener.incoming().flatten() {
                let sites = Arc::clone(&sites);
                std::thread::spawn(move || answer(stream, &sites));
            }
        });
    }
    sites
}

struct Probe {
    app: AppHandle<Wry>,
    window: Window<Wry>,
    sites: Arc<Sites>,
    heard: Heard,
    profile: ProfileId,
}

fn wait_for<T>(what: &str, mut look: impl FnMut() -> Option<T>) -> T {
    let start = Instant::now();
    loop {
        if let Some(found) = look() {
            return found;
        }
        assert!(start.elapsed() < STEP_LIMIT, "timed out: {what}");
        std::thread::sleep(Duration::from_millis(40));
    }
}

impl Probe {
    fn registry(&self) -> tauri::State<'_, BrowserRegistry> {
        self.app.state::<BrowserRegistry>()
    }

    fn open(&self, session: &str, address: &str) -> String {
        let tab = open_tab(
            &self.window,
            OpenTab::at(
                session,
                self.profile,
                Url::parse(address).expect("address"),
                PANE,
                true,
            ),
        )
        .expect("tab opens");
        self.loaded(&tab.id);
        tab.id
    }

    fn loaded(&self, tab_id: &str) {
        wait_for("a loaded page", || {
            (self.try_eval(tab_id, "document.readyState")? == "complete").then_some(())
        });
    }

    fn try_eval(&self, tab_id: &str, script: &str) -> Option<serde_json::Value> {
        let webview = self.app.get_webview(&label_of(tab_id))?;
        let (sender, receiver) = std::sync::mpsc::channel();
        webview
            .eval_with_callback(script, move |answer| {
                let _ = sender.send(answer);
            })
            .ok()?;
        let answer = receiver.recv_timeout(Duration::from_secs(2)).ok()?;
        serde_json::from_str(&answer).ok()
    }

    fn eval(&self, tab_id: &str, script: &str) -> serde_json::Value {
        self.try_eval(tab_id, script)
            .unwrap_or(serde_json::Value::Null)
    }

    fn click(&self, tab_id: &str, id: &str) {
        self.eval(
            tab_id,
            &format!("document.getElementById('{id}').click(),1"),
        );
    }

    fn native<T: Send + 'static>(
        &self,
        tab_id: &str,
        read: impl FnOnce(*mut AnyObject) -> T + Send + 'static,
    ) -> T {
        let webview = self
            .app
            .get_webview(&label_of(tab_id))
            .expect("a live view");
        let (sender, receiver) = std::sync::mpsc::channel();
        webview
            .with_webview(move |platform| {
                let _ = sender.send(read(platform.inner().cast()));
            })
            .expect("asked");
        receiver.recv_timeout(STEP_LIMIT).expect("answered")
    }

    fn popup_of(&self, opener: &str, session: &str) -> TabFacts {
        wait_for("a popup tab", || {
            self.registry()
                .list(session, "main")
                .into_iter()
                .find(|tab| tab.opener_id.as_deref() == Some(opener))
        })
    }

    fn heard_of(&self, event: &str, key: &str, tab_id: &str) -> Option<serde_json::Value> {
        lock_or_recover(&self.heard)
            .iter()
            .find(|(name, payload)| name == event && payload[key] == tab_id)
            .map(|(_, payload)| payload.clone())
    }

    fn refusals_of(&self, opener: &str) -> Vec<String> {
        lock_or_recover(&self.heard)
            .iter()
            .filter(|(name, payload)| name == POPUP_REFUSED_EVENT && payload["openerId"] == opener)
            .map(|(_, payload)| payload["reason"].as_str().unwrap_or_default().to_string())
            .collect()
    }

    fn end(&self, session: &str) {
        let closed = close_session(&self.app, session);
        assert!(closed.failed.is_empty(), "{:?}", closed.failed);
        assert!(self.registry().session_tab_ids(session).is_empty());
    }

    fn finishes(&self, name: &str, opener: &str, session: &str) {
        let popup = self.popup_of(opener, session);
        wait_for("the popup announced", || {
            self.heard_of(TAB_OPENED_EVENT, "id", &popup.id)
        });
        let ended = wait_for(&format!("{name}: the popup ended"), || {
            self.heard_of(TAB_ENDED_EVENT, "tabId", &popup.id)
        });
        assert_eq!(ended["openerId"], opener);
        assert!(
            self.registry().facts(&popup.id).is_none(),
            "{name}: row left"
        );
        assert!(self.app.get_webview(&label_of(&popup.id)).is_none());
        let got = self.eval(opener, "got.filter((m)=>m[1].ok)");
        assert_eq!(
            got,
            serde_json::json!([[self.sites.site, { "ok": true }, true]]),
            "{name}: the message"
        );
        wait_for(&format!("{name}: popup.closed"), || {
            (self.eval(opener, "w.closed") == true).then_some(())
        });
        assert!(self
            .eval(opener, "document.cookie")
            .as_str()
            .is_some_and(|cookie| cookie.contains("session=harborline")));
        println!("ok {name}: message, close, popup.closed, cookie, no tab left");
    }
}

fn click_in_first_frame(view: *mut AnyObject) {
    let target = view as usize;
    let on_tree = RcBlock::new(move |tree: *mut AnyObject| unsafe {
        let frames: *mut AnyObject = msg_send![tree, childFrames];
        let first: *mut AnyObject = msg_send![frames, firstObject];
        let info: *mut AnyObject = msg_send![first, info];
        let world: *mut AnyObject = msg_send![class!(WKContentWorld), pageWorld];
        let script: *mut AnyObject = msg_send![
            class!(NSString),
            stringWithUTF8String: c"document.getElementById('b').click(),1".as_ptr()
        ];
        let done = RcBlock::new(|_: *mut AnyObject, _: *mut AnyObject| ());
        let _: () = msg_send![
            target as *mut AnyObject,
            evaluateJavaScript: script,
            inFrame: info,
            inContentWorld: world,
            completionHandler: &*done
        ];
    });
    let _: () = unsafe { msg_send![view, _frames: &*on_tree] };
}

fn scripts_of(view: *mut AnyObject) -> usize {
    unsafe {
        let configuration: *mut AnyObject = msg_send![view, configuration];
        let controller: *mut AnyObject = msg_send![configuration, userContentController];
        let scripts: *mut AnyObject = msg_send![controller, userScripts];
        msg_send![scripts, count]
    }
}

fn a_sign_in_popup_finishes(probe: &Probe) {
    let opener = probe.open("sign-in", &format!("{}/", probe.sites.site));
    let scripts = probe.native(&opener, scripts_of);
    probe.click(&opener, "go");
    let popup = probe.popup_of(&opener, "sign-in");
    assert_eq!(probe.eval(&opener, "opened"), true);
    assert_eq!(popup.url, format!("{}/authorize", probe.sites.idp));
    assert!(!popup.is_shown);
    assert_eq!(probe.native(&popup.id, scripts_of), scripts);
    assert_eq!(probe.native(&opener, scripts_of), scripts);
    show_tab(&probe.window, &popup.id, now_ms()).expect("shows");
    hide_tab(&probe.app, &opener, now_ms()).expect("hides");
    wait_for("the provider page", || {
        (probe.try_eval(&popup.id, "window.hadOpener")? == true).then_some(())
    });
    assert_eq!(
        probe.eval(&popup.id, "navigator.userAgent"),
        probe.eval(&opener, "navigator.userAgent")
    );
    probe.finishes("sign-in by popup", &opener, "sign-in");
    assert_eq!(probe.native(&opener, scripts_of), scripts);
    assert_eq!(
        probe.eval(&opener, "typeof webkit.messageHandlers.goodboyPasskey"),
        "object"
    );
    probe.end("sign-in");
}

fn a_blank_popup_keeps_its_page_and_finishes(probe: &Probe, button: &str, kept: serde_json::Value) {
    let opener = probe.open(button, &format!("{}/", probe.sites.site));
    probe.click(&opener, button);
    probe.popup_of(&opener, button);
    probe.finishes(&format!("{button} first"), &opener, button);
    assert_eq!(probe.eval(&opener, "kept"), kept);
    probe.end(button);
}

fn opener_policies(probe: &Probe) {
    let opener = probe.open("coop-site", &format!("{}/guarded", probe.sites.site));
    probe.click(&opener, "go");
    probe.finishes("site with same-origin-allow-popups", &opener, "coop-site");
    probe.end("coop-site");

    let opener = probe.open("coop-idp", &format!("{}/", probe.sites.site));
    let address = format!("{}/authorize-coop", probe.sites.idp);
    probe.eval(&opener, &format!("start('{address}'),1"));
    let popup = probe.popup_of(&opener, "coop-idp");
    wait_for("the last page", || {
        let title = probe.try_eval(&popup.id, "document.title")?;
        (title == "Finishing").then_some(())
    });
    println!(
        "note provider with same-origin-allow-popups: opener in popup {}, popup.closed at the site {}",
        probe.eval(&popup.id, "window.opener!==null"),
        probe.eval(&opener, "w.closed"),
    );
    probe.end("coop-idp");
}

fn no_opener(probe: &Probe) {
    let opener = probe.open("alone", &format!("{}/", probe.sites.site));
    probe.click(&opener, "alone");
    let popup = probe.popup_of(&opener, "alone");
    probe.loaded(&popup.id);
    assert_eq!(probe.eval(&opener, "alone_===null"), true);
    wait_for("the plain page", || {
        (probe.try_eval(&popup.id, "document.title")? == "Plain").then_some(())
    });
    assert_eq!(probe.eval(&popup.id, "window.opener===null"), true);
    close_tab(&probe.app, &popup.id).expect("closes");
    for (link, has_opener) in [("link", false), ("kept", true)] {
        probe.click(&opener, link);
        let popup = probe.popup_of(&opener, "alone");
        wait_for("the linked page", || {
            (probe.try_eval(&popup.id, "document.title")? == "Plain").then_some(())
        });
        assert_eq!(probe.eval(&popup.id, "window.opener!==null"), has_opener);
        close_tab(&probe.app, &popup.id).expect("closes");
    }
    println!("ok noopener, link with a target, link with rel=opener");
    probe.end("alone");
}

fn from_a_frame(probe: &Probe) {
    let opener = probe.open("frame", &format!("{}/", probe.sites.site));
    std::thread::sleep(QUIET);
    probe.native(&opener, click_in_first_frame);
    probe.popup_of(&opener, "frame");
    wait_for("the frame hears its popup", || {
        let got = probe.try_eval(&opener, "got.some((m)=>m[1].frame==='from popup')")?;
        (got == true).then_some(())
    });
    println!("ok popup from an inner frame of another site");
    probe.end("frame");
}

fn without_a_click(probe: &Probe) {
    let opener = probe.open("auto", &format!("{}/auto", probe.sites.site));
    let result = wait_for("the answer", || {
        let result = probe.try_eval(&opener, "result")?;
        (result != "waiting").then_some(result)
    });
    assert_eq!(result, "refused");
    assert_eq!(probe.registry().session_tab_ids("auto").len(), 1);
    println!("ok a popup without a click is refused");
    probe.end("auto");
}

fn an_agent_press(probe: &Probe) {
    let opener = probe.open("press", &format!("{}/", probe.sites.site));
    let webview = probe
        .app
        .get_webview(&label_of(&opener))
        .expect("a live view");
    for id in ["link", "alone", "go"] {
        let body = format!(
            "await new Promise((done) => setTimeout(done, 600)); document.getElementById('{id}').click(); return 'pressed'"
        );
        let call = ActCall {
            body: &body,
            arguments: &[],
        };
        assert_eq!(run_act(&webview, call, "none").expect("pressed"), "pressed");
        let popup = probe.popup_of(&opener, "press");
        close_tab(&probe.app, &popup.id).expect("closes");
    }
    println!("ok a press of the Scout, 600 ms after its outline, still opens a window");
    probe.end("press");
}

struct Scout<'a> {
    probe: &'a Probe,
    tab: String,
    session: &'static str,
}

impl Scout<'_> {
    fn find_ref(&self, name: &str) -> Option<String> {
        let answer = self.listed();
        let row = answer["controls"]
            .as_array()?
            .iter()
            .find(|row| row["name"] == name)?;
        Some(row["ref"].as_str()?.to_string())
    }

    fn listed(&self) -> serde_json::Value {
        live::list(
            &self.probe.app,
            ListCall {
                tab_id: &self.tab,
                session_id: self.session,
                role: "scout",
                run_id: None,
                reference: None,
            },
        )
        .expect("controls")
    }

    fn ref_of(&self, name: &str) -> String {
        self.find_ref(name)
            .unwrap_or_else(|| panic!("no control named {name} in {}", self.listed()))
            .to_string()
    }

    fn act(
        &self,
        verb: Verb,
        reference: &str,
        text: Option<&str>,
    ) -> Result<serde_json::Value, BridgeError> {
        self.act_at(verb, reference, text, None)
    }

    fn act_at(
        &self,
        verb: Verb,
        reference: &str,
        text: Option<&str>,
        to: Option<&str>,
    ) -> Result<serde_json::Value, BridgeError> {
        live::act(
            &self.probe.app,
            LiveAct {
                actor: Actor {
                    session_id: self.session.to_string(),
                    turn: None,
                    run_id: None,
                },
                tab_id: &self.tab,
                verb,
                reference,
                text,
                option: None,
                to,
                files: None,
            },
        )
    }

    fn choose(&self, reference: &str, option: &str) -> Result<serde_json::Value, BridgeError> {
        live::act(
            &self.probe.app,
            LiveAct {
                actor: Actor {
                    session_id: self.session.to_string(),
                    turn: None,
                    run_id: None,
                },
                tab_id: &self.tab,
                verb: Verb::Choose,
                reference,
                text: None,
                option: Some(option),
                to: None,
                files: None,
            },
        )
    }

    fn attach(
        &self,
        reference: &str,
        folder: &Path,
        names: &[&str],
    ) -> Result<serde_json::Value, BridgeError> {
        let roots = Roots {
            folders: vec![Folder::held(folder).expect("a folder")],
            ..Roots::default()
        };
        let grant = Grant::new(move || Some(roots.clone()));
        let paths: Vec<PathBuf> = names.iter().map(|name| folder.join(name)).collect();
        live::act(
            &self.probe.app,
            LiveAct {
                actor: Actor {
                    session_id: self.session.to_string(),
                    turn: None,
                    run_id: None,
                },
                tab_id: &self.tab,
                verb: Verb::Attach,
                reference,
                text: None,
                option: None,
                to: None,
                files: Some(Picking {
                    grant: &grant,
                    paths: &paths,
                }),
            },
        )
    }

    fn write(
        &self,
        name: &str,
        text: &str,
        to: Option<&str>,
    ) -> Result<serde_json::Value, BridgeError> {
        self.act_at(Verb::Type, &self.ref_of(name), Some(text), to)
    }

    fn click(&self, reference: &str) -> Result<serde_json::Value, BridgeError> {
        self.act(Verb::Click, reference, None)
    }

    fn answered(&self, asked: &serde_json::Value, is_allowed: bool) {
        assert_eq!(asked["state"], "asked", "{asked}");
        std::thread::sleep(QUIET);
        live::answer(
            &self.probe.app,
            AnswerCall {
                tab_id: &self.tab,
                session_id: self.session,
                ask_id: asked["ask"].as_str().expect("an ask"),
                is_allowed,
            },
        )
        .expect("an answer");
    }
}

fn begin(probe: &Probe, (session, tab): (&str, &str), asked: StartAs) {
    let request = SiteLend {
        tab_id: tab,
        session_id: session,
        site: &probe.sites.site,
        can_act: true,
        now_ms: now_ms(),
    };
    let (lend, _) = probe
        .registry()
        .begin_site_lend(request, asked)
        .expect("lent");
    assert_eq!(lend.is_covered, asked.is_covered);
}

fn lent<'a>(probe: &'a Probe, session: &'static str, path: &str) -> Scout<'a> {
    let tab = probe.open(session, &format!("{}{path}", probe.sites.site));
    let plain = StartAs {
        start: None,
        is_covered: false,
    };
    begin(probe, (session, &tab), plain);
    Scout {
        probe,
        tab,
        session,
    }
}

fn a_scout_works_in_a_lent_tab(probe: &Probe) {
    let scout = lent(probe, "scout", "/orders");
    let tab = scout.tab.clone();

    let filters = scout.ref_of("Show filters");
    let clicked = scout
        .click(&filters)
        .expect("a click on a control just read");
    assert_eq!(clicked["state"], "done");
    assert_eq!(probe.eval(&tab, "pressed"), 1);
    assert_eq!(scout.ref_of("Show filters"), filters);
    let find = scout.ref_of("Find an order");
    scout
        .act(Verb::Type, &find, Some("Northwind"))
        .expect("types");
    assert_eq!(probe.eval(&tab, "order.value"), "Northwind");
    println!("ok a Scout reads the controls, then clicks and types in the ones it read");

    probe.eval(&tab, "window.old=true,location.reload(),1");
    wait_for("the page again", || {
        let read = probe.try_eval(&tab, "document.readyState+typeof window.old")?;
        (read == "completeundefined").then_some(())
    });
    let stale = scout
        .click(&filters)
        .expect_err("a control of the old page");
    assert!(stale.message.contains("is gone"), "{}", stale.message);
    assert_eq!(probe.eval(&tab, "pressed"), 0);
    scout
        .click(&scout.ref_of("Show filters"))
        .expect("the retry after controls");
    assert_eq!(probe.eval(&tab, "pressed"), 1);
    println!("ok a control of an old page is gone, and the retry after controls works");

    scout
        .click(&scout.ref_of("Order 42"))
        .expect("a link inside the site");
    wait_for("the order", || {
        (probe.try_eval(&tab, "document.title")? == "Order 42").then_some(())
    });
    println!("ok a link inside the site opens its page");

    close_tab(&probe.app, &tab).expect("closes");
    assert!(scout.click(&filters).is_err());
    println!("ok a tab closed in the middle answers with a refusal");
    probe.end("scout");
}

fn a_scout_never_wipes_a_field(probe: &Probe) {
    let scout = lent(probe, "notes", "/notes");
    let about = || probe.eval(&scout.tab, "about.value");
    let rich = || probe.eval(&scout.tab, "rich.innerText.trim()");

    for (name, text) in [
        ("Description", "x"),
        ("Description", "\n"),
        ("Summary", "\n"),
    ] {
        assert!(scout.write(name, text, None).is_err(), "{name}");
    }
    assert_eq!(about(), "First line\nSecond line");
    assert_eq!(rich(), "Old summary");

    let added = scout
        .write("Description", "\nThird line", Some("end"))
        .expect("adds");
    assert_eq!(about(), "First line\nSecond line\nThird line");
    assert_eq!(
        added["field"]["holds"],
        "First line\nSecond line\nThird line"
    );
    assert_eq!(added["field"]["isAsTyped"], true);
    let more = scout
        .write("Summary", " and more", Some("end"))
        .expect("adds to a rich field");
    assert_eq!(rich(), "Old summary and more");
    assert_eq!(more["field"]["isAsTyped"], true, "{more}");
    assert!(scout.write("Address", "x", Some("end")).is_err());
    assert_eq!(probe.eval(&scout.tab, "mail.value"), "a@acme.test");
    println!("ok a field that holds text is added to and never wiped");

    let shots = || probe.eval(&scout.tab, "shot.querySelectorAll('img').length");
    assert!(scout.write("Screenshot", "Seen on Acme", None).is_err());
    assert_eq!(shots(), 1);
    scout
        .write("Screenshot", "Seen on Acme", Some("end"))
        .expect("adds after a picture");
    assert_eq!(shots(), 1);
    assert_eq!(
        probe.eval(&scout.tab, "shot.innerText.trim()"),
        "Seen on Acme"
    );
    let reply = scout.write("Reply", "On it", None).expect("types");
    assert_eq!(reply["field"]["isAsTyped"], true, "{reply}");
    let inner = scout
        .write("Inner reply", "On it", None)
        .expect("types in a field in a shadow root");
    assert_eq!(inner["state"], "done", "{inner}");
    assert_eq!(
        probe.eval(
            &scout.tab,
            "host.shadowRoot.querySelector('div').innerText.trim()"
        ),
        "On it"
    );
    let lines = scout.write("Steps", "Two", Some("end")).expect("adds");
    assert_eq!(probe.eval(&scout.tab, "lines.value"), "One\nTwo");
    assert_eq!(lines["field"]["isAsTyped"], true, "{lines}");
    println!("ok a picture stays in a rich field, and a line end is not a change");

    assert!(scout.write("Setup", "password: ***", Some("all")).is_err());
    assert_eq!(
        probe.eval(&scout.tab, "token.value"),
        "password: hunter2hunter2"
    );
    println!("ok the mask of a secret is never written over it");

    scout
        .write("Summary", "New summary", Some("all"))
        .expect("replaces");
    assert_eq!(rich(), "New summary");
    let asked = scout.write("Description", "", Some("all")).expect("asks");
    assert_ne!(about(), "");
    scout.answered(&asked, true);
    assert_eq!(about(), "");
    println!("ok a field is replaced when told to, and emptied only after a yes");

    let moved = scout.write("Jump", "4", None).expect("typed");
    assert_eq!(moved["state"], "done", "{moved}");
    assert!(moved.get("field").is_none(), "{moved}");
    assert!(moved["next"].as_str().is_some(), "{moved}");
    println!("ok a page that moves on while it is written is done, and says it was not read");
    probe.end("notes");
}

fn a_scout_shows_where_it_presses_and_every_save_asks(probe: &Probe) {
    let scout = lent(probe, "draft", "/draft");
    let drawn = "document.querySelectorAll('html > div[aria-hidden=true]').length";
    let looked = scout
        .click(&scout.ref_of("Preview"))
        .expect("a harmless press");
    assert_eq!(looked["state"], "done");
    assert_eq!(probe.eval(&scout.tab, "looked"), 1);
    assert_eq!(probe.eval(&scout.tab, drawn), 1);
    let save = scout.ref_of("Save changes");
    let first = scout.click(&save).expect("asks");
    assert_eq!(first["state"], "asked", "{first}");
    assert_eq!(probe.eval(&scout.tab, "saved.length"), 0);
    scout.answered(&first, true);
    assert_eq!(probe.eval(&scout.tab, "saved.length"), 1);
    let again = scout.click(&save).expect("asks again");
    assert_eq!(again["state"], "asked", "{again}");
    assert_eq!(probe.eval(&scout.tab, "saved.length"), 1);
    println!("ok every save asks, also the second one");

    probe.eval(
        &scout.tab,
        "document.body.insertAdjacentHTML('beforeend','<dialog id=box><button type=button>Show more</button></dialog>'),box.showModal(),1",
    );
    scout.answered(&again, false);
    scout
        .click(&scout.ref_of("Show more"))
        .expect("a harmless press in a dialog");
    let risen = "[...document.querySelectorAll('html > div[aria-hidden=true]')].filter(host=>host.matches(':popover-open')).length";
    assert_eq!(probe.eval(&scout.tab, risen), 1);
    probe.eval(&scout.tab, "box.close(),1");
    println!("ok the pointer rises over a dialog of the page");

    probe.registry().end_lend(&scout.tab, EndReason::Taken);
    announce_ends(&probe.app);
    wait_for("the pointer to leave", || {
        (probe.eval(&scout.tab, drawn) == 0).then_some(())
    });
    println!("ok the pointer shows while the Scout works and leaves with the lend");
    probe.end("draft");
}

fn a_scout_presses_what_a_person_allowed(probe: &Probe) {
    let scout = lent(probe, "asks", "/issues");
    let opened = scout.click(&scout.ref_of("Issue 7")).expect("a link");
    assert_eq!(opened["path"], "/issue-7");
    assert_eq!(opened["changed"], true);
    println!("ok a link the page opens by itself");

    let name = scout.ref_of("Issue title");
    let create = scout.ref_of("Create issue");
    let typing = scout
        .act(Verb::Type, &name, Some("Northwind export"))
        .expect("asks to type");
    scout.answered(&typing, true);
    assert_eq!(
        probe.eval(&scout.tab, "app.querySelector('#name').innerText"),
        "Northwind export"
    );
    scout.answered(&scout.click(&create).expect("asks"), false);
    assert_eq!(probe.eval(&scout.tab, "made.length"), 0);
    scout.answered(&scout.click(&create).expect("asks again"), true);
    assert_eq!(
        probe.eval(&scout.tab, "made"),
        serde_json::json!(["Northwind export"])
    );
    println!("ok a yes types and presses once, a no presses nothing");
    probe.end("asks");
}

fn a_scout_attaches_what_a_person_allowed(probe: &Probe) {
    let scout = lent(probe, "files", "/files");
    let folder = std::env::temp_dir().join(format!("goodboy-probe-{}", uuid_v4()));
    std::fs::create_dir_all(&folder).expect("folder");
    let mut large = vec![7_u8; 10 * 1024 * 1024];
    large.push(0);
    large.remove(0);
    for (name, body) in [
        ("report.pdf", large.as_slice()),
        ("one.png", b"1a".as_slice()),
        ("two.png", b"2b".as_slice()),
    ] {
        std::fs::write(folder.join(name), body).expect("file");
    }
    let put = |name: &str, files: &[&str]| {
        let asked = scout
            .attach(&scout.ref_of(name), &folder, files)
            .expect("asks");
        assert_eq!(probe.eval(&scout.tab, "got"), serde_json::json!([]));
        scout.answered(&asked, true);
        let got = wait_for("the files", || {
            let got = probe.try_eval(&scout.tab, "got")?;
            (got.as_array()?.len() == files.len()).then_some(got)
        });
        probe.eval(&scout.tab, "got=[],1");
        got
    };

    let size = 10 * 1024 * 1024;
    assert_eq!(
        put("Statement", &["report.pdf"]),
        serde_json::json!([["one", "report.pdf", "application/pdf", size, 7, 0]])
    );
    assert_eq!(
        put("Pictures", &["one.png", "two.png"]),
        serde_json::json!([
            ["many", "one.png", "image/png", 2, 49, 97],
            ["many", "two.png", "image/png", 2, 50, 98]
        ])
    );
    assert_eq!(
        put("Signed copy", &["one.png"]),
        serde_json::json!([["hid", "one.png", "image/png", 2, 49, 97]])
    );
    println!("ok a yes puts files in one field, in many and in one behind its label");
    assert_eq!(
        put("Drop files here", &["one.png"]),
        serde_json::json!([["zone", "one.png", "image/png", 2, 49, 97]])
    );
    assert_eq!(
        put("Note", &["one.png"]),
        serde_json::json!([["note", "one.png", "image/png", 2, 49, 97]])
    );
    println!("ok a yes drops files on a zone and pastes them in an editor");

    let field = scout.ref_of("Statement");
    let several = scout
        .attach(&field, &folder, &["one.png", "two.png"])
        .expect_err("one file only");
    assert!(several.message.contains("one file"), "{}", several.message);
    let kind = scout
        .attach(&scout.ref_of("Pictures"), &folder, &["report.pdf"])
        .expect_err("pictures only");
    assert!(kind.message.contains("kind of file"), "{}", kind.message);
    let clicked = scout.click(&field).expect_err("never clicked");
    assert!(clicked.message.contains("attach"), "{}", clicked.message);
    println!("ok a field refuses what it does not take, and is never clicked");
    let _ = std::fs::remove_dir_all(folder);
    probe.end("files");
}

fn begin_covered(probe: &Probe, tab: &str) {
    let session = probe.registry().lend_of(tab).expect("lent").session_id;
    let wide = StartAs {
        start: Some(LendStart::Hand),
        is_covered: true,
    };
    begin(probe, (&session, tab), wide);
}

fn done(answer: Result<serde_json::Value, BridgeError>) {
    let answer = answer.expect("a step");
    assert_eq!(answer["state"], "done", "{answer}");
}

fn a_covered_scout_edits_a_request_from_start_to_end_with_no_question(probe: &Probe) {
    let scout = lent(probe, "request", "/request-42");
    begin_covered(probe, &scout.tab);
    let names = ["one.png", "two.png", "three.png", "four.png"];
    let folder = std::env::temp_dir().join(format!("goodboy-probe-{}", uuid_v4()));
    std::fs::create_dir_all(&folder).expect("folder");
    for name in names {
        std::fs::write(folder.join(name), name).expect("file");
    }

    done(scout.click(&scout.ref_of("Edit description")));
    done(scout.click(&scout.ref_of("Description")));
    done(scout.click(&scout.ref_of("Cancel")));
    done(scout.click(&scout.ref_of("Edit description")));
    let attached = scout
        .attach(&scout.ref_of("Add pictures"), &folder, &names)
        .expect("attached");
    assert_eq!(attached["state"], "attached", "{attached}");
    wait_for("the uploads", || {
        (probe.try_eval(&scout.tab, "uploads")? == 0).then_some(())
    });
    let held = probe.eval(&scout.tab, "at('about').value");
    let held = held.as_str().expect("text");
    let rows: Vec<String> = names
        .iter()
        .map(|name| format!("| {name} | ![{name}](/uploads/{name}) |"))
        .collect();
    assert!(names
        .iter()
        .all(|name| held.contains(&format!("/uploads/{name}"))));
    let longer = format!(
        "{}\n{}",
        "A new and longer text. ".repeat(60),
        rows.join("\n")
    );
    done(scout.write("Description", &longer, Some("all")));
    done(scout.click(&scout.ref_of("Save changes")));
    assert_eq!(
        probe.eval(&scout.tab, "at('said').textContent"),
        longer.as_str()
    );
    assert!(!scout.ref_of("Edit description").is_empty());
    println!("ok a covered Scout edits, attaches four pictures, saves and reads back, no question");

    let removal = scout.ref_of("Delete request");
    let asked = scout.click(&removal).expect("asks");
    assert_eq!(asked["state"], "asked", "{asked}");
    assert_eq!(probe.eval(&scout.tab, "removed"), 0);
    scout.answered(&asked, false);
    assert_eq!(probe.eval(&scout.tab, "removed"), 0);
    println!("ok a removal still asks a covered Scout");

    let asked = scout
        .click(&scout.ref_of("Erase rows"))
        .expect("asks by a slotted name");
    assert_eq!(asked["state"], "asked", "{asked}");
    scout.answered(&asked, false);
    let asked = scout
        .click(&scout.ref_of("Next step"))
        .expect("asks by the button behind the label");
    assert_eq!(asked["state"], "asked", "{asked}");
    scout.answered(&asked, false);
    let place = scout.ref_of("Place");
    let asked = scout.choose(&place, "ublic").expect("asks");
    assert_eq!(asked["state"], "asked", "{asked}");
    let shown = probe.registry().lend_of(&scout.tab).expect("lent").act.ask;
    assert_eq!(
        shown.expect("a question").text.as_deref(),
        Some("Public to all")
    );
    scout.answered(&asked, false);
    assert_eq!(probe.eval(&scout.tab, "place.value"), "Team");
    done(scout.choose(&scout.ref_of("Place"), "attach"));
    assert_eq!(probe.eval(&scout.tab, "place.value"), "attach");
    assert_eq!(probe.eval(&scout.tab, "removed"), 0);
    println!("ok a slotted name and the whole text of a choice are what is read");
    let _ = std::fs::remove_dir_all(folder);
    probe.end("request");
}

fn a_scout_opens_the_second_item_of_a_list_with_no_question(probe: &Probe) {
    let second = "Delete old rows, pay less and send more: every trick of ledger-core";
    for (session, is_wide) in [("clips", true), ("clips-narrow", false)] {
        let scout = lent(probe, session, "/clips");
        if is_wide {
            begin_covered(probe, &scout.tab);
        }
        done(scout.click(&scout.ref_of(second)));
        assert_eq!(probe.eval(&scout.tab, "document.title"), "Second clip");
        probe.end(session);
    }
    println!("ok the second item of a list opens with no question, covered or not");
}

fn refusals(probe: &Probe) {
    let opener = probe.open("full", &format!("{}/", probe.sites.site));
    probe.click(&opener, "bad");
    wait_for("the refusal told", || {
        (!probe.refusals_of(&opener).is_empty()).then_some(())
    });
    assert_eq!(probe.refusals_of(&opener), vec!["not-web-address"]);
    assert_eq!(probe.eval(&opener, "bad_===null"), true);
    for _ in 0..=MAX_HIDDEN_POPUPS {
        probe.click(&opener, "many");
    }
    wait_for("the full refusal", || {
        (probe.refusals_of(&opener).len() == 2).then_some(())
    });
    assert_eq!(
        probe.refusals_of(&opener),
        vec!["not-web-address", "too-many-popups"]
    );
    assert_eq!(
        probe.eval(&opener, "many_"),
        serde_json::json!([true, true, true, true, false])
    );
    println!("ok an app address and a fifth popup are refused and told");
    probe.end("full");
    assert_eq!(probe.app.webviews().len(), 1, "a view was left");
    println!("ok closing the session closes its four popups");
}

fn guards_of_a_popup(probe: &Probe) {
    let opener = probe.open("guards", &format!("{}/", probe.sites.site));
    probe.click(&opener, "blank");
    let popup = probe.popup_of(&opener, "guards");
    probe.eval(&opener, "w.location='tauri://localhost/index.html',1");
    std::thread::sleep(Duration::from_millis(200));
    assert_ne!(
        probe
            .eval(&popup.id, "location.protocol")
            .as_str()
            .unwrap_or_default(),
        "tauri:"
    );
    let ask = "webkit.messageHandlers.goodboyPasskey.postMessage(JSON.stringify({kind:'get',ask:1,options:{}})).catch(()=>0),1";
    probe.eval(&popup.id, ask);
    wait_for("the ask lands on the popup", || {
        probe
            .registry()
            .facts(&popup.id)
            .is_some_and(|facts| facts.is_passkey_blocked)
            .then_some(())
    });
    assert!(probe
        .registry()
        .facts(&opener)
        .is_some_and(|facts| !facts.is_passkey_blocked));
    let forwards = probe.native(&popup.id, |view| unsafe {
        let delegate: *mut AnyObject = msg_send![view, UIDelegate];
        let has_media: Bool = msg_send![delegate, respondsToSelector: sel!(webView:requestMediaCapturePermissionForOrigin:initiatedByFrame:type:decisionHandler:)];
        let has_files: Bool = msg_send![delegate, respondsToSelector: sel!(webView:runOpenPanelWithParameters:initiatedByFrame:completionHandler:)];
        has_media.as_bool() && has_files.as_bool()
    });
    assert!(forwards, "the camera question and the file picker stay");
    assert!(probe.registry().lend_of(&popup.id).is_none());
    println!("ok app address refused in a popup, passkey ask reaches the popup only, camera and files still answered");
    probe.end("guards");
}

fn a_plain_tab_does_not_close_itself(probe: &Probe) {
    let tab = probe.open("plain", &format!("{}/alone", probe.sites.site));
    probe.eval(&tab, "window.close(),1");
    std::thread::sleep(QUIET);
    assert!(probe.registry().facts(&tab).is_some());
    println!("ok a tab the person opened stays when its page calls close");
    probe.end("plain");
}

fn popups_beside_busy_tabs(probe: &Probe) {
    let opener = probe.open("busy", &format!("{}/", probe.sites.site));
    let app = probe.app.clone();
    let window = probe.window.clone();
    let profile = probe.profile;
    let worker = std::thread::spawn(move || {
        for _ in 0..12 {
            let tab = open_tab(
                &window,
                OpenTab::at(
                    "other",
                    profile,
                    Url::parse("about:blank").expect("address"),
                    PANE,
                    true,
                ),
            )
            .expect("opens");
            close_tab(&app, &tab.id).expect("closes");
        }
    });
    for _ in 0..4 {
        probe.click(&opener, "many");
    }
    wait_for("no deadlock", || worker.is_finished().then_some(()));
    worker.join().expect("worker");
    println!("ok popups while other tabs open and close, no deadlock");
    probe.end("busy");
}

fn drive(probe: &Probe) {
    if std::env::var(PART_ENV).as_deref() == Ok("uploads") {
        upload_tests::drive_uploads(probe);
        return;
    }
    if std::env::var(PART_ENV).as_deref() == Ok("ways") {
        ways_tests::drive_ways(probe);
        return;
    }
    if std::env::var(PART_ENV).as_deref() == Ok("answers") {
        ways_tests::drive_answers(probe);
        return;
    }
    if std::env::var(PART_ENV).as_deref() == Ok("gate") {
        gate_tests::drive_gate(probe);
        return;
    }
    if std::env::var(PART_ENV).as_deref() == Ok("jobs") {
        jobs_tests::drive_jobs(probe);
        return;
    }
    a_sign_in_popup_finishes(probe);
    a_blank_popup_keeps_its_page_and_finishes(
        probe,
        "blank",
        serde_json::json!([7, "Please wait"]),
    );
    a_blank_popup_keeps_its_page_and_finishes(probe, "empty", serde_json::json!([8, ""]));
    opener_policies(probe);
    no_opener(probe);
    from_a_frame(probe);
    without_a_click(probe);
    an_agent_press(probe);
    a_scout_works_in_a_lent_tab(probe);
    a_scout_never_wipes_a_field(probe);
    a_scout_shows_where_it_presses_and_every_save_asks(probe);
    a_scout_presses_what_a_person_allowed(probe);
    a_scout_attaches_what_a_person_allowed(probe);
    a_covered_scout_edits_a_request_from_start_to_end_with_no_question(probe);
    a_scout_opens_the_second_item_of_a_list_with_no_question(probe);
    refusals(probe);
    guards_of_a_popup(probe);
    a_plain_tab_does_not_close_itself(probe);
    popups_beside_busy_tabs(probe);
}

fn remove_store(app: &AppHandle<Wry>, profile: ProfileId) {
    let (sender, receiver) = std::sync::mpsc::channel::<bool>();
    let _ = app.run_on_main_thread(move || {
        let bytes = profile.bytes();
        let done = RcBlock::new(move |error: *mut AnyObject| {
            let _ = sender.send(error.is_null());
        });
        unsafe {
            let made: objc2::rc::Allocated<AnyObject> = msg_send![class!(NSUUID), alloc];
            let identifier: objc2::rc::Retained<AnyObject> =
                msg_send![made, initWithUUIDBytes: &bytes];
            let _: () = msg_send![class!(WKWebsiteDataStore), removeDataStoreForIdentifier: &*identifier, completionHandler: &*done];
        }
    });
    let is_removed = receiver.recv_timeout(STEP_LIMIT).unwrap_or(false);
    println!("probe store removed: {is_removed}");
}

fn run_app() {
    crate::platform::web_punctuation::keep_as_written();
    let mut app = tauri::Builder::<Wry>::new()
        .manage(BrowserRegistry::default())
        .manage(PageKeys::default())
        .manage(BrowserProfiles::unavailable())
        .on_permission_request(|webview, kind| {
            crate::browser::media::answer_of(webview.label(), kind)
        })
        .build(mock_context(noop_assets()))
        .expect("app builds");
    app.set_activation_policy(ActivationPolicy::Prohibited);
    app.run(|app, event| {
        if !matches!(event, RunEvent::Ready) {
            return;
        }
        let app = app.clone();
        std::thread::spawn(move || {
            let outcome = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| start(&app)));
            std::process::exit(i32::from(outcome.is_err()));
        });
    });
}

fn start(app: &AppHandle<Wry>) {
    let heard: Heard = Arc::default();
    for event in [TAB_OPENED_EVENT, TAB_ENDED_EVENT, POPUP_REFUSED_EVENT] {
        let heard = Arc::clone(&heard);
        app.listen_any(event, move |told| {
            let payload = serde_json::from_str(told.payload()).unwrap_or_default();
            lock_or_recover(&heard).push((event.to_string(), payload));
        });
    }
    WebviewWindowBuilder::new(
        app,
        "main",
        WebviewUrl::External(Url::parse("about:blank").expect("address")),
    )
    .visible(false)
    .focused(false)
    .position(OFF_SCREEN, OFF_SCREEN)
    .inner_size(640.0, 480.0)
    .build()
    .expect("window");
    let probe = Probe {
        app: app.clone(),
        window: app.get_window("main").expect("window"),
        sites: serve(),
        heard,
        profile: ProfileId::of_workspace(&uuid_v4()).expect("workspace id"),
    };
    let outcome = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| drive(&probe)));
    for session in probe.registry().session_ids() {
        close_session(app, &session);
    }
    std::thread::sleep(QUIET);
    remove_store(app, probe.profile);
    if let Err(panic) = outcome {
        std::panic::resume_unwind(panic);
    }
}

#[used]
#[link_section = "__DATA,__mod_init_func"]
static RUN_IN_CHILD: extern "C" fn() = run_in_child;

extern "C" fn run_in_child() {
    if std::env::var_os(PROBE_ENV).is_none() {
        return;
    }
    let ended = std::panic::catch_unwind(run_app);
    std::process::exit(i32::from(ended.is_err()));
}

fn run_probe(part: &str) {
    let mut command = std::process::Command::new(std::env::current_exe().expect("test binary"));
    command.env(PROBE_ENV, "1").env(PART_ENV, part);
    let output =
        crate::proc::probe::run(command, Instant::now() + CHILD_LIMIT).expect("probe starts");
    println!("{}", output.stdout);
    println!("{}", output.stderr);
    assert!(!output.timed_out, "probe timed out");
    assert_eq!(output.code, Some(0));
}

#[test]
#[ignore = "drives real WKWebViews: cargo test --lib popup::tests::native_tests -- --ignored --nocapture"]
fn a_popup_keeps_its_thread_in_real_webkit() {
    run_probe("popups");
}

#[test]
#[ignore = "drives real WKWebViews: cargo test --lib popup::tests::native_tests -- --ignored --nocapture"]
fn an_upload_ends_in_real_webkit() {
    run_probe("uploads");
}

#[test]
#[ignore = "drives real WKWebViews: cargo test --lib popup::tests::native_tests -- --ignored --nocapture"]
fn the_ways_sites_take_files_in_real_webkit() {
    run_probe("ways");
}

#[test]
#[ignore = "drives real WKWebViews: cargo test --lib popup::tests::native_tests -- --ignored --nocapture"]
fn the_ways_sites_get_a_true_answer_in_real_webkit() {
    run_probe("answers");
}

#[test]
#[ignore = "drives real WKWebViews: cargo test --lib popup::tests::native_tests -- --ignored --nocapture"]
fn the_usual_jobs_end_in_real_webkit() {
    run_probe("jobs");
}

#[test]
#[ignore = "drives real WKWebViews: cargo test --lib popup::tests::native_tests -- --ignored --nocapture"]
fn an_act_is_judged_by_all_it_touches_in_real_webkit() {
    run_probe("gate");
}
