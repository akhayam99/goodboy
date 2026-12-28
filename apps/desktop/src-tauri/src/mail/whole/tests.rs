use super::*;
use crate::mail::mime::spans::TextSpanKind;

const MAX: usize = 200 * 1024;

fn leaf(mime_type: &str, size: usize) -> Leaf {
    Leaf {
        section: "1".to_string(),
        mime_type: mime_type.to_string(),
        params: vec![("charset".to_string(), b"utf-8".to_vec())],
        encoding: "8bit".to_string(),
        size: size as u64,
        is_attached: false,
        disposition_params: Vec::new(),
        version_of: Some(String::new()),
    }
}

fn whole(plain: &str, html: &str) -> MailWhole {
    let (text, page) = (
        leaf("text/plain", plain.len()),
        leaf("text/html", html.len()),
    );
    let body = Body {
        leaf: &text,
        bytes: plain.as_bytes(),
    };
    let formatted = Body {
        leaf: &page,
        bytes: html.as_bytes(),
    };
    let found = whole_of(&body, Some(formatted), MAX);
    assert_eq!(
        found.text,
        MailText::from(body_text(&text, plain.as_bytes(), MAX))
    );
    found
}

#[test]
fn a_notice_glued_in_the_plain_part_is_drawn_with_its_titles() {
    let plain = "English Hello Robin, the registry of Cascadia moves on 9 March. Please have your key at hand. Read the guide Thank you\n\nItaliano Ciao Robin, il registro di Cascadia si sposta il 9 marzo. Leggi la guida Grazie\n\nDeutsch Hallo Robin, das Register von Cascadia zieht am 9. März um. Zur Anleitung Danke";
    let html = "<html><head><style>.lead{color:#222}@media (max-width:600px){.lead{display:none}}</style></head><body bgcolor=\"#ffffff\"><div style=\"display:none;font-size:1px\">The registry moves</div><h2>English</h2><p class=\"lead\">Hello Robin,</p><p>the registry of Cascadia moves on 9 March. Please have your key at hand.</p><p><a href=\"https://cascadia.example/en\">Read the guide</a></p><p>Thank you</p><h2>Italiano</h2><p>Ciao Robin,</p><p>il registro di Cascadia si sposta il 9 marzo.</p><p><a href=\"https://cascadia.example/it\">Leggi la guida</a></p><p>Grazie</p><h2>Deutsch</h2><p>Hallo Robin,</p><p>das Register von Cascadia zieht am 9. M&#228;rz um.</p><p><a href=\"https://cascadia.example/de\">Zur Anleitung</a></p><p>Danke</p></body></html>";
    let drawn = whole(plain, html).formatted.unwrap();
    assert!(drawn
        .text
        .starts_with("English\n\nHello Robin,\n\nthe registry"));
    let kinds: Vec<TextSpanKind> = drawn.spans.unwrap().iter().map(|span| span.kind).collect();
    let count = |kind| kinds.iter().filter(|found| **found == kind).count();
    assert_eq!(count(TextSpanKind::Title), 3);
    assert_eq!(count(TextSpanKind::Link), 3);
}

#[test]
fn a_shop_offer_is_drawn_with_its_list_and_its_buttons() {
    let plain = "Dear Robin, 60 days of Northwind Plus are free. You can: send parcels without a limit keep 200 GB of files call support at night Start (https://shop.northwind.example/plus?from=mail) Leave https://shop.northwind.example/leave";
    let html = "<table bgcolor=\"#f4f4f4\"><tr><td style=\"font-size:0px\"><div style=\"font-size:14px\"><h1>60 days free</h1><p>Dear Robin, 60 days of Northwind Plus are free. You can:</p><ul><li>send parcels without a limit</li><li>keep 200 GB of files</li><li>call support at night</li></ul></div></td></tr><tr><td bgcolor=\"#0a7d4f\"><a href=\"https://click.northwind-mail.example/c/1\" style=\"color:#ffffff;display:block\">Start</a></td></tr><tr><td><a href=\"https://shop.northwind.example/leave\">Leave</a></td></tr></table>";
    let found = whole(plain, html);
    assert_eq!(
        found.link_hosts,
        ["shop.northwind.example", "click.northwind-mail.example"]
    );
    let drawn = found.formatted.unwrap();
    assert_eq!(drawn.text, "60 days free\n\nDear Robin, 60 days of Northwind Plus are free. You can:\n\n- send parcels without a limit\n- keep 200 GB of files\n- call support at night\n\nStart (https://click.northwind-mail.example/c/1)\nLeave (https://shop.northwind.example/leave)");
}

#[test]
fn the_plain_part_is_drawn_when_the_formatted_one_says_less() {
    let plain = "Hello Robin, the invoice of December is ready and waits for you.";
    for html in [
        "",
        "<img src=\"https://acme.example/all.png\">",
        "<a href=\"https://acme.example/x\"><img src=y></a>",
        "<p>See the pictures</p>",
        "<p style=\"display:none\">Hello Robin, the invoice of December is ready and waits for you.</p>",
        "<p style=\"color:#fff\">Hello Robin, the invoice of December is ready and waits for you.</p>",
        "<div>Hello Robin, the invoice of December is ready and waits for you.<br></div>",
    ] {
        assert_eq!(whole(plain, html).formatted, None, "{html}");
    }
}

#[test]
fn a_formatted_part_that_is_not_drawn_is_sent_apart_to_be_judged() {
    let plain = "Hello Robin, the invoice of December is ready and waits for you. ".repeat(4);
    let code = whole(&plain, "<p>Your verification code is 482913.</p>");
    assert_eq!(code.formatted, None);
    assert_eq!(
        code.undrawn.as_deref(),
        Some("Your verification code is 482913.")
    );
    let link = whole(
        &plain,
        "<a href=\"https://acme.example/login?token=a81f02c9d7\"><img src=y></a>",
    );
    assert_eq!(link.formatted, None);
    assert!(link.undrawn.unwrap().contains("token=a81f02c9d7"));
    assert_eq!(link.link_hosts, Vec::<String>::new());

    let same = format!("<div>{}</div>", plain.trim());
    assert_eq!(whole(plain.trim(), &same).undrawn, None);
    assert_eq!(whole(&plain, "").undrawn, None);
    let drawn = whole("Open it", "<h1>Your code</h1><p>482913</p>");
    assert!(drawn.formatted.is_some());
    assert_eq!(drawn.undrawn, None);
}

#[test]
fn a_formatted_part_that_says_something_else_is_drawn_and_its_sites_are_counted() {
    let found = whole(
        "Open this mail in a browser: https://acme.example/v",
        "<p>Your account is limited. <a href=\"https://login-secure.example/c\">Confirm it here today</a></p>",
    );
    assert!(found.formatted.unwrap().text.contains("limited"));
    assert_eq!(found.link_hosts, ["acme.example", "login-secure.example"]);
}

#[test]
fn a_cut_formatted_part_gives_way_to_a_whole_plain_one() {
    let plain = "a word ".repeat(100);
    let html = format!("<h1>Words</h1><p>{}</p>", "a word ".repeat(400_000));
    let cut = whole(&plain, &html);
    assert_eq!(cut.formatted, None);
    assert!(cut.undrawn.is_some_and(|text| text.len() <= MAX));
    let drawn = whole(&"a word ".repeat(60_000), &html).formatted.unwrap();
    assert!(drawn.is_text_cut);
    assert!(drawn.text.len() <= MAX);
}
