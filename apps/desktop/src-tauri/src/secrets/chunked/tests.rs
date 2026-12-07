use std::cell::RefCell;
use std::collections::BTreeMap;

use super::*;

const UNITS: usize = 64;

thread_local! {
    static SAVED: RefCell<BTreeMap<String, String>> = const { RefCell::new(BTreeMap::new()) };
}

fn fake_read(key: &str) -> Result<Option<String>, SecretError> {
    Ok(SAVED.with(|saved| saved.borrow().get(key).cloned()))
}

fn fake_write(key: &str, value: &str) -> Result<(), SecretError> {
    if blob_size(value) > UNITS {
        return Err(SecretError::Io(std::io::Error::other("blob over the cap")));
    }
    SAVED.with(|saved| {
        saved
            .borrow_mut()
            .insert(key.to_string(), value.to_string())
    });
    Ok(())
}

fn fake_remove(key: &str) -> Result<(), SecretError> {
    SAVED.with(|saved| saved.borrow_mut().remove(key));
    Ok(())
}

const FAKE: Store = Store {
    read: fake_read,
    write: fake_write,
    remove: fake_remove,
};

fn keys() -> Vec<String> {
    SAVED.with(|saved| saved.borrow().keys().cloned().collect())
}

#[test]
fn a_value_under_the_cap_is_one_plain_entry() {
    set(&FAKE, "acme", "short", UNITS).expect("set");
    assert_eq!(keys(), ["acme"]);
    assert_eq!(read(&FAKE, "acme").expect("read").as_deref(), Some("short"));
}

#[test]
fn a_value_over_the_cap_round_trips_through_numbered_parts() {
    let value = "northwind-token-é😀-0123456789".repeat(3);
    assert!(fake_write("probe", &value).is_err());
    set(&FAKE, "acme", &value, UNITS).expect("set");
    assert!(keys().len() > 2);
    assert_eq!(read(&FAKE, "acme").expect("read"), Some(value));
}

#[test]
fn a_part_never_splits_a_surrogate_pair() {
    let parts = parts_of("abcdefg😀h", 16);
    assert_eq!(parts, ["abcdefg", "😀h"]);
    assert!(parts.iter().all(|part| blob_size(part) <= 16));
}

#[test]
fn shrinking_or_clearing_a_value_leaves_no_stale_part() {
    set(&FAKE, "acme", &"x".repeat(160), UNITS).expect("big");
    set(&FAKE, "acme", &"y".repeat(80), UNITS).expect("smaller");
    assert_eq!(keys(), ["acme", "acme.part1", "acme.part2", "acme.part3"]);
    assert_eq!(read(&FAKE, "acme").expect("read"), Some("y".repeat(80)));

    set(&FAKE, "acme", "tiny", UNITS).expect("tiny");
    assert_eq!(keys(), ["acme"]);

    set(&FAKE, "acme", &"z".repeat(120), UNITS).expect("big again");
    clear(&FAKE, "acme").expect("clear");
    assert!(keys().is_empty());
    assert_eq!(read(&FAKE, "acme").expect("read"), None);
}

#[test]
fn a_missing_part_is_an_error_not_a_short_secret() {
    set(&FAKE, "acme", &"x".repeat(80), UNITS).expect("set");
    fake_remove("acme.part2").expect("remove");
    assert!(matches!(
        read(&FAKE, "acme"),
        Err(SecretError::Incomplete(2))
    ));
}

#[test]
fn a_short_value_that_looks_like_the_marker_is_still_read_back_as_itself() {
    let value = format!("{MARKER}3");
    set(&FAKE, "acme", &value, 64).expect("set");
    assert_eq!(keys(), ["acme", "acme.part1"]);
    assert_eq!(read(&FAKE, "acme").expect("read"), Some(value));
}
