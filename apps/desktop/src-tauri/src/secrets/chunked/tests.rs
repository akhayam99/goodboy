use std::cell::{Cell, RefCell};
use std::collections::BTreeMap;

use super::*;

const UNITS: usize = 64;

thread_local! {
    static SAVED: RefCell<BTreeMap<String, String>> = const { RefCell::new(BTreeMap::new()) };
    static CHANGES_LEFT: Cell<Option<usize>> = const { Cell::new(None) };
}

fn spend_a_change() -> Result<(), SecretError> {
    let Some(left) = CHANGES_LEFT.get() else {
        return Ok(());
    };
    if left == 0 {
        return Err(SecretError::Io(std::io::Error::other("the store is full")));
    }
    CHANGES_LEFT.set(Some(left - 1));
    Ok(())
}

fn fake_read(key: &str) -> Result<Option<String>, SecretError> {
    Ok(SAVED.with(|saved| saved.borrow().get(key).cloned()))
}

fn fake_write(key: &str, value: &str) -> Result<(), SecretError> {
    if blob_size(value) > UNITS {
        return Err(SecretError::Io(std::io::Error::other("blob over the cap")));
    }
    spend_a_change()?;
    SAVED.with(|saved| {
        saved
            .borrow_mut()
            .insert(key.to_string(), value.to_string())
    });
    Ok(())
}

fn fake_remove(key: &str) -> Result<(), SecretError> {
    spend_a_change()?;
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
    assert_eq!(keys().len(), 4);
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
    let second = keys().into_iter().nth(2).expect("a second part");
    fake_remove(&second).expect("remove");
    assert!(matches!(
        read(&FAKE, "acme"),
        Err(SecretError::Incomplete(2))
    ));
}

#[test]
fn a_short_value_that_looks_like_the_marker_is_still_read_back_as_itself() {
    let value = format!("{MARKER}3");
    set(&FAKE, "acme", &value, 64).expect("set");
    assert_eq!(keys().len(), 2);
    assert_eq!(read(&FAKE, "acme").expect("read"), Some(value));
}

#[test]
fn a_save_cut_at_any_step_leaves_the_old_secret_or_the_new_one_whole() {
    let long_old = "o".repeat(150);
    let long_new = "n".repeat(100);
    let changes = [
        (long_old.as_str(), long_new.as_str()),
        ("old", long_new.as_str()),
        (long_old.as_str(), "new"),
        ("old", "new"),
    ];
    for (old, new) in changes {
        for allowed in 0..20 {
            SAVED.with(|saved| saved.borrow_mut().clear());
            set(&FAKE, "acme", old, UNITS).expect("the old secret");

            CHANGES_LEFT.set(Some(allowed));
            let outcome = set(&FAKE, "acme", new, UNITS);
            CHANGES_LEFT.set(None);

            let expected = match outcome {
                Ok(()) => new,
                Err(_) => old,
            };
            let kept = read(&FAKE, "acme").expect("a whole secret");
            assert_eq!(kept.as_deref(), Some(expected), "after {allowed} changes");

            set(&FAKE, "acme", new, UNITS).expect("the second try");
            assert_eq!(read(&FAKE, "acme").expect("read").as_deref(), Some(new));
            clear(&FAKE, "acme").expect("clear");
            assert!(keys().is_empty(), "after {allowed} changes: {:?}", keys());
        }
    }
}

#[test]
fn a_removal_cut_at_any_step_says_so_and_ends_at_the_second_try() {
    for allowed in 0..5 {
        SAVED.with(|saved| saved.borrow_mut().clear());
        set(&FAKE, "acme", &"o".repeat(150), UNITS).expect("set");

        CHANGES_LEFT.set(Some(allowed));
        let outcome = clear(&FAKE, "acme");
        CHANGES_LEFT.set(None);

        assert!(outcome.is_err(), "after {allowed} changes");
        clear(&FAKE, "acme").expect("the second try");
        assert!(keys().is_empty(), "after {allowed} changes: {:?}", keys());
    }
}

#[test]
fn a_store_that_cannot_be_read_is_never_written_over() {
    fn unreadable(_key: &str) -> Result<Option<String>, SecretError> {
        Err(SecretError::Io(std::io::Error::other("locked")))
    }
    let locked = Store {
        read: unreadable,
        ..FAKE
    };
    assert!(set(&locked, "acme", &"n".repeat(100), UNITS).is_err());
    assert!(keys().is_empty());
}
