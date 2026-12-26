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
