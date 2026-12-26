const MAX_ADDRESS_LEN: usize = 2048;

#[derive(Debug, PartialEq, Eq)]
pub(super) enum BimiRecord {
    Absent,
    Present { evidence: Option<String> },
}

pub(super) fn record_of(texts: &[String]) -> BimiRecord {
    let mut records = texts.iter().filter(|text| is_bimi(text));
    let Some(record) = records.next() else {
        return BimiRecord::Absent;
    };
    if records.next().is_some() {
        return BimiRecord::Present { evidence: None };
    }
    BimiRecord::Present {
        evidence: evidence_of(record),
    }
}

fn tags(record: &str) -> impl Iterator<Item = (&str, &str)> {
    record
        .split(';')
        .filter_map(|part| part.split_once('='))
        .map(|(name, value)| (name.trim(), value.trim()))
}

fn is_bimi(record: &str) -> bool {
    tags(record).next() == Some(("v", "BIMI1"))
}

fn evidence_of(record: &str) -> Option<String> {
    tags(record)
        .find(|(name, _)| *name == "a")
        .map(|(_, value)| value)
        .filter(|value| value.starts_with("https://") && value.len() <= MAX_ADDRESS_LEN)
        .map(str::to_string)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn read(texts: &[&str]) -> BimiRecord {
        record_of(
            &texts
                .iter()
                .map(|text| text.to_string())
                .collect::<Vec<_>>(),
        )
    }

    fn with(evidence: &str) -> BimiRecord {
        BimiRecord::Present {
            evidence: Some(evidence.to_string()),
        }
    }

    #[test]
    fn the_evidence_address_is_read_with_spaces_and_a_trailing_semicolon() {
        assert_eq!(
            read(&["v=BIMI1; l=https://acme.example/l.svg; a=https://acme.example/m.pem;"]),
            with("https://acme.example/m.pem")
        );
        assert_eq!(
            read(&[" v = BIMI1 ;a= https://acme.example/m.pem "]),
            with("https://acme.example/m.pem")
        );
    }

    #[test]
    fn a_record_without_usable_evidence_is_present_and_empty() {
        for record in [
            "v=BIMI1; l=https://acme.example/l.svg;",
            "v=BIMI1; a=; l=;",
            "v=BIMI1; a=http://acme.example/m.pem",
            "v=BIMI1; a=self",
        ] {
            assert_eq!(read(&[record]), BimiRecord::Present { evidence: None });
        }
        assert_eq!(
            read(&[
                "v=BIMI1; a=https://a.example/1",
                "v=BIMI1; a=https://a.example/2"
            ]),
            BimiRecord::Present { evidence: None }
        );
    }

    #[test]
    fn another_text_record_is_not_a_bimi_record() {
        assert_eq!(read(&["v=spf1 -all", "a=b; v=BIMI1"]), BimiRecord::Absent);
        assert_eq!(read(&[]), BimiRecord::Absent);
    }
}
