use crate::mail::mime::html::{seen_text_of_html, text_of_html};

fn seen(html: &str) -> Option<String> {
    seen_text_of_html(html).map(|page| page.text)
}

fn styled(css: &str, html: &str) -> Option<String> {
    seen(&format!("<style>{css}</style>{html}"))
}

#[test]
fn text_a_mail_app_hides_is_left_out() {
    for style in [
        "display:none",
        "display : NONE !important",
        "dis/**/play:none",
        "visibility:hidden",
        "opacity:0.01",
        "font-size:0",
        "font-size:1px",
        "font:0/0 a",
        "max-height:0;mso-hide:all",
        "height:0;overflow:hidden",
        "width:0px;overflow:hidden",
        "text-indent:-9999px",
        "position:absolute;left:-9999px",
        "clip:rect(0, 0, 0, 0)",
        "color:transparent",
        "color:rgba(0, 0, 0, 0)",
        "color:#fff;background:#ffffff",
        "background-color:rgb(250,250,250);color:white",
        "color:ivory;background:ivory",
    ] {
        let html = format!("a<div style=\"{style}\">hidden <b>too</b></div>b");
        assert_eq!(seen(&html).as_deref(), Some("a\nb"), "{style}");
    }
    for html in [
        "a<div hidden>x</div>b",
        "a<table bgcolor=\"#ffffff\"><tr><td><font color=\"ffffff\">x</font></td></tr></table>b",
        "<body bgcolor=ffffff>a<p style=\"color:#fefefe\">x</p>b",
    ] {
        let found = seen(html).unwrap();
        assert!(!found.contains('x'), "{html}: {found}");
    }
}

#[test]
fn text_a_mail_app_shows_is_kept() {
    for html in [
        "<td style=\"font-size:0px\"><div style=\"font-size:13px\">seen</div></td>",
        "<div style=\"visibility:hidden\"><p style=\"visibility:visible\">seen</p></div>",
        "<td bgcolor=\"#0a7d4f\"><a style=\"color:#fff\">seen</a></td>",
        "<td style=\"background:url(x.png)\"><p style=\"color:#fff\">seen</p></td>",
        "<td style=\"background:linear-gradient(red, blue)\"><p style=\"color:#fff\">seen</p></td>",
        "<p style=\"display:none\">x<p>seen",
        "<table><tr><td style=\"display:none\">x<td>seen</table>",
        "<p style=\"opacity:0.9;height:0;margin-left:-20px;font:600 14px/20px Arial\">seen</p>",
        "<p style=\"mso-hide:all\">seen</p>",
    ] {
        assert_eq!(seen(html).as_deref(), Some("seen"), "{html}");
    }
}

#[test]
fn a_style_sheet_hides_and_shows_like_a_style_on_the_element() {
    for (css, expected) in [
        (".x{display:none}", Some("b")),
        ("p.x, h1 {display:none!important}", Some("b")),
        ("#y{font-size:0}", Some("b")),
        ("/* .x{display:none} */", Some("a\n\nb")),
        ("@media screen{.x{display:none}}", Some("b")),
        (
            "@media only screen and (max-width: 600px){.x{display:none}}",
            Some("a\n\nb"),
        ),
        ("@media print{.x{display:none}}", Some("a\n\nb")),
        ("@font-face{font-family:x} .z{display:none}", Some("a\n\nb")),
        (".x:hover{display:none}", Some("a\n\nb")),
        (".x{display:none} p.x{display:block}", Some("a\n\nb")),
        (".x{color:#fff;background:#0a7d4f}", Some("a\n\nb")),
    ] {
        let html = "<p class=\"w x\" id=y>a</p><p>b</p>";
        assert_eq!(styled(css, html).as_deref(), expected, "{css}");
    }
}

#[test]
fn a_style_nobody_can_be_sure_of_gives_no_formatted_text() {
    let html = "<div class=w><p class=x>a</p></div><p>b</p>";
    for css in [
        ".w .x{display:none}",
        "p[class=x]{display:none}",
        "@media (min-width:1px){.x{display:none}}",
        "@media (max-width:9000px){.x{display:none}}",
        "@supports (display:grid){.x{font-size:0}}",
        ".x{d\\69splay:none}",
        ".x{color:#fff}",
        ".w .x{color:#fff;background:#fff}",
    ] {
        assert_eq!(styled(css, html), None, "{css}");
    }
    for css in [".w .q{display:none}", ".w .x{font-size:15px;color:#333}"] {
        assert_eq!(styled(css, html).as_deref(), Some("a\n\nb"), "{css}");
    }
    assert_eq!(seen("<p style=\"color:#fff\">a</p>"), None);
    let many: String = (0..1_100).map(|n| format!(".c{n}{{color:red}}")).collect();
    assert_eq!(styled(&many, html), None);
}

#[test]
fn a_link_with_hidden_words_is_not_drawn_and_a_picture_link_is() {
    let link = |inside: &str| {
        seen(&format!(
            "a <a href=\"https://acme.example/x\">{inside}</a> b"
        ))
        .unwrap()
    };
    assert_eq!(link("<i style=\"font-size:0\">x</i>"), "a b");
    assert_eq!(link("<img src=y>"), "a (https://acme.example/x) b");
    assert_eq!(link("go"), "a go (https://acme.example/x) b");
}

#[test]
fn quotes_numbers_code_and_blank_lines_read_like_plain_text() {
    for (html, expected) in [
        (
            "Yes.<blockquote type=cite>Can you?<br>Nora</blockquote>Robin",
            "Yes.\n\n> Can you?\n> Nora\n\nRobin",
        ),
        ("<blockquote>Set apart</blockquote>", "Set apart"),
        (
            "<ol><li><p>One</p></li><li>Two<ul><li>Under</li></ul></li><li>Three</li></ol>",
            "1. One\n\n2. Two\n\n- Under\n\n3. Three",
        ),
        ("<ol start=4><li>Four</ol>", "4. Four"),
        (
            "<pre>fn a() {\n    b  c\n}</pre>done",
            "fn a() {\n    b  c\n}\ndone",
        ),
        ("a<br><br>b<br>c", "a\n\nb\nc"),
        (
            "<a style=\"display:block\" href=\"https://acme.example/1\">One</a><a style=\"display:block\" href=\"https://acme.example/2\">Two</a>",
            "One (https://acme.example/1)\nTwo (https://acme.example/2)",
        ),
    ] {
        assert_eq!(seen(html).as_deref(), Some(expected), "{html}");
    }
}

#[test]
fn a_huge_or_deep_page_is_read_in_bounded_time() {
    let row = "<tr class=\"a b\"><td style=\"color:#333;font-size:14px\">Jacket <a href=\"https://acme.example/j\">24</a></td></tr>";
    let css: String = (0..900).map(|n| format!(".a{{color:#{n:03}}}")).collect();
    let pages = [
        format!("<table>{}</table>", row.repeat(3_000_000 / row.len())),
        format!("<style>{css}</style>{}", row.repeat(3_000_000 / row.len())),
        "<div style=\"color:red\">x".repeat(3_000_000 / 24),
        "<style>".repeat(400_000),
        format!("<style>{}</style>x", "@media screen{".repeat(15_000)),
        format!("<style>{}</style>x", "a,".repeat(100_000)),
        "<p style=\"".repeat(300_000),
        "<li><td>".repeat(300_000),
        "<!--".repeat(700_000),
        "&".repeat(3_000_000),
        "&#x".repeat(1_000_000),
        "<".repeat(3_000_000),
        "</div>".repeat(500_000),
        format!("<p {}>x", "a=b ".repeat(700_000)),
        format!("<p class=\"{}\">x", "a ".repeat(1_400_000)),
        format!("<p style=\"{}\">x", "color:red;".repeat(300_000)),
        format!(
            "<style>{css}</style>{}",
            "<b class=\"a b c d\">x</b>".repeat(120_000)
        ),
        "<a href=\"https://acme.example/".repeat(100_000),
        "<a href=\"https://acme.example/j\">x".repeat(80_000),
        format!(
            "<a href=\"https://acme.example/{}\">x</a>",
            "j".repeat(3_000_000)
        ),
        "<ol><li>".repeat(120).repeat(3_000),
        format!("<pre>{}</pre>", " \n".repeat(1_500_000)),
    ];
    for page in pages {
        let started = std::time::Instant::now();
        let found = seen(&page);
        assert!(started.elapsed().as_secs() < 20, "{}", &page[..40]);
        assert!(found.is_none_or(|text| text.len() <= page.len() * 2));
    }
    assert_eq!(seen(&format!("{}x", "<div>".repeat(300))), None);
}

#[test]
fn the_judged_text_of_an_html_mail_does_not_change() {
    let html = "<p style=\"font-size:0px\"><b style=\"font-size:14px\">x</b></p><ol><li>One</ol><pre>a\n b</pre>c<br><br>d<blockquote type=cite>q</blockquote>";
    assert_eq!(text_of_html(html).text, "- One\n\na b\nc\nd\n\nq");
}
