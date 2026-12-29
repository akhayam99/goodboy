use super::super::{clear, read, set, SERVICE};
use super::WINDOWS_BLOB_BYTES;

fn test_key() -> String {
    format!("goodboy-test.{:016x}", rand::random::<u64>())
}

fn assert_no_part_is_left(key: &str) {
    for generation in super::GENERATIONS {
        let first = super::part_key(key, generation, 1);
        let part = keyring::Entry::new(SERVICE, &first).expect("entry");
        assert!(matches!(part.get_password(), Err(keyring::Error::NoEntry)));
    }
}

#[test]
fn credential_manager_refuses_a_single_blob_over_the_cap() {
    let key = test_key();
    let value = "a".repeat(WINDOWS_BLOB_BYTES / 2 + 1);
    let entry = keyring::Entry::new(SERVICE, &key).expect("entry");
    assert!(entry.set_password(&value).is_err());
    let _ = entry.delete_credential();
}

#[test]
fn a_secret_above_the_cap_round_trips_through_credential_manager() {
    let key = test_key();
    let value: String = "harborline-é😀-".repeat(400);
    assert!(super::blob_size(&value) > WINDOWS_BLOB_BYTES);

    set(&key, &value).expect("set a big secret");
    assert_eq!(read(&key).expect("read").as_deref(), Some(value.as_str()));

    set(&key, "small").expect("shrink");
    assert_eq!(read(&key).expect("read").as_deref(), Some("small"));
    assert_no_part_is_left(&key);

    set(&key, &value).expect("grow again");
    clear(&key).expect("clear");
    assert_eq!(read(&key).expect("read"), None);
    assert_no_part_is_left(&key);
}
