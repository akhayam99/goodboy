use super::*;

fn text(html: &str) -> String {
    text_of_html(html).text
}

#[test]
fn a_newsletter_keeps_paragraphs_and_lists_and_loses_the_rest() {
    let html = "<!DOCTYPE html><html><head><title>Northwind</title><style>p{color:red}</style></head><body><!-- track --><div style=\"display: none !important\">preheader</div><h1>Novit&agrave; di dicembre</h1><p>Ciao Ana,<br>ecco cosa c&#8217;&egrave;:</p><ul><li>Fatture</li><li>Ordini &amp; resi</li></ul><script>alert('<p>x</p>')</script><p>A&nbsp;presto</p></body></html>";
    assert_eq!(
        text(html),
        "Novit\u{e0} di dicembre\n\nCiao Ana,\necco cosa c\u{2019}\u{e8}:\n\n- Fatture\n- Ordini & resi\n\nA presto"
    );
}

#[test]
fn hidden_elements_stay_hidden_until_they_close() {
    for (html, expected) in [
        ("<div hidden><div>a</div>b</div>c", "c"),
        ("<span style='VISIBILITY : hidden'>a</span>b", "b"),
        ("<div style=\"font-size:0px\">a</div>b", "b"),
        ("<div style=\"max-height:0;overflow:hidden\">a</div>b", "b"),
        ("<head><meta charset=utf-8><body>seen", "seen"),
        ("<svg><text>a</text></svg>b", "b"),
        ("<div style=\"font-size:0.9em\">seen</div>", "seen"),
        ("2 < 3 and 4 > 1", "2 < 3 and 4 > 1"),
        ("a<br/>b", "a\nb"),
        ("<script src=\"x\" />seen", "seen"),
        ("<td>uno</td><td>due</td>", "uno due"),
        ("x&unknown;y&#x20AC;", "x&unknown;y\u{20ac}"),
        ("pre\u{200c}\u{34f}\u{feff} head", "pre head"),
    ] {
        assert_eq!(text(html), expected, "{html}");
    }
}

#[test]
fn link_hosts_come_from_hrefs_and_from_the_text_once_each() {
    let html = "<a href=\"HTTPS://Pay.Acme.Example:8443/x?y=1\">paga</a> <a href='https://user@evil.cascadia.example\\path'>qui</a> <a href=\"mailto:a@b.example\">m</a> vedi https://pay.acme.example/again e http://northwind.example.";
    assert_eq!(
        text_of_html(html).hosts.into_hosts(),
        vec![
            "pay.acme.example",
            "evil.cascadia.example",
            "northwind.example"
        ]
    );
}

#[test]
fn a_hidden_link_is_still_counted_and_hosts_stop_at_twenty() {
    let html: String = (0..100)
        .map(|index| format!("<div hidden><a href=\"https://h{index}.acme.example\">x</a></div>"))
        .collect();
    assert_eq!(text_of_html(&html).hosts.into_hosts().len(), 20);
}

#[test]
fn broken_and_hostile_markup_is_read_in_bounded_time() {
    for html in [
        "<div".repeat(50_000),
        "<div>".repeat(50_000),
        "</div>".repeat(50_000),
        "<a href=\"".repeat(20_000),
        "<!--".repeat(50_000),
        "&".repeat(200_000),
        "<p style='display:none'>".repeat(20_000),
        format!("<div {}>x", "a=1 ".repeat(50_000)),
        "<<<<<<<<".repeat(20_000),
        "\u{e8}<\u{e8}>&\u{e8};".repeat(10_000),
    ] {
        let found = text_of_html(&html);
        assert!(found.text.len() <= html.len() * 2);
    }
}

fn spanned(html: &str) -> Vec<(TextSpanKind, String, String)> {
    let page = text_of_html(html);
    let units: Vec<u16> = page.text.encode_utf16().collect();
    page.spans
        .iter()
        .map(|span| {
            (
                span.kind,
                String::from_utf16(&units[span.from..span.to]).unwrap(),
                String::from_utf16(&units[span.to..span.end]).unwrap(),
            )
        })
        .collect()
}

fn link(words: &str, address: &str) -> (TextSpanKind, String, String) {
    (TextSpanKind::Link, words.to_string(), address.to_string())
}

fn title(words: &str) -> (TextSpanKind, String, String) {
    (TextSpanKind::Title, words.to_string(), String::new())
}

#[test]
fn a_span_names_the_words_of_a_link_and_what_follows_is_its_address() {
    for (html, expected) in [
        (
            "\u{1f600} Vedi <a href=\"https://acme.example/p\"> i dettagli </a>qui",
            vec![link("i dettagli", " (https://acme.example/p)")],
        ),
        (
            "Vai <a href=\"https://acme.example\">https://acme.example/</a>",
            vec![link("https://acme.example/", "")],
        ),
        (
            "x <a href=\"https://acme.example\"><img src=y></a>",
            vec![link("", "(https://acme.example)")],
        ),
        (
            "<a href=\"https://acme.example\"><p>Uno</p><p>Due</p></a>",
            vec![link("Uno\n\nDue", "\n\n(https://acme.example)")],
        ),
        ("<a href=\"/pay\">a</a> <a href=\"javascript:x()\">b</a> <a href=\"data:text/html,x\">c</a> <a href=\"mailto:a@acme.example\">d</a>", vec![]),
        ("<div hidden><a href=\"https://acme.example\">x</a></div>y", vec![]),
    ] {
        assert_eq!(spanned(html), expected, "{html}");
    }
}

#[test]
fn a_span_names_the_titles_a_reader_sees() {
    for (html, expected) in [
        (
            "<p>a</p><h1> Uno </h1><p>b</p><H3>Due</H3>",
            vec![title("Uno"), title("Due")],
        ),
        (
            "<h2><a href=\"https://acme.example\">Uno</a></h2>b",
            vec![
                title("Uno (https://acme.example)"),
                link("Uno", " (https://acme.example)"),
            ],
        ),
        ("<h2></h2><h2 hidden>x</h2><p>b</p>", vec![]),
        ("<h2>open<p>b</p>", vec![]),
    ] {
        let mut found = spanned(html);
        found.sort_by_key(|(kind, _, _)| *kind == TextSpanKind::Link);
        assert_eq!(found, expected, "{html}");
    }
}

#[test]
fn spans_are_in_order_and_bounded() {
    let html = "<h2>t</h2><a href=\"https://acme.example/x\">y</a> ".repeat(5_000);
    let spans = text_of_html(&html).spans;
    assert_eq!(spans.len(), 2_000);
    assert!(spans.windows(2).all(|pair| pair[0].from <= pair[1].from));
}
