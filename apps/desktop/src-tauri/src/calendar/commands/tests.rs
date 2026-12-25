use std::sync::Arc;

use super::*;
use crate::calendar::eventkit::test_support::{raw_event, FakeStore};
use crate::calendar::guest_photos::test_support::{jpeg, FakeBook};
use crate::calendar::vault::test_support::FakeVault;
use crate::integrations::http::test_support::{http_response, serve_sequence, within_bound};

const START_MS: i64 = 1_795_773_600_000;

fn feed(uid: &str) -> String {
    format!(
        "BEGIN:VCALENDAR\r\nX-WR-CALNAME:Northwind team\r\nBEGIN:VEVENT\r\nUID:{uid}\r\nSUMMARY:Northwind review\r\nDTSTART:20261127T100000Z\r\nDTEND:20261127T103000Z\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n"
    )
}

fn deps(store: FakeStore, vault: Arc<FakeVault>) -> Deps {
    Deps {
        store: Arc::new(store),
        vault,
    }
}

fn mac() -> SourceRef {
    SourceRef {
        id: "mac".to_string(),
        kind: SourceKind::Eventkit,
    }
}

fn link(id: &str) -> SourceRef {
    SourceRef {
        id: id.to_string(),
        kind: SourceKind::Ics,
    }
}

fn day() -> Range {
    Range::checked(START_MS - 3_600_000, START_MS + 86_400_000).unwrap()
}

#[tokio::test]
async fn access_is_asked_only_while_it_was_never_decided() {
    let store = Arc::new(FakeStore::with(AccessState::NotDetermined));
    let deps = Deps {
        store: store.clone(),
        vault: Arc::new(FakeVault::default()),
    };
    assert_eq!(
        request_access_with(&deps).await.unwrap(),
        AccessState::Granted
    );
    assert_eq!(store.request_count(), 1);
    assert_eq!(
        request_access_with(&deps).await.unwrap(),
        AccessState::Granted
    );
    assert_eq!(store.request_count(), 1);

    let denied = Arc::new(FakeStore::with(AccessState::Denied));
    let deps = Deps {
        store: denied.clone(),
        vault: Arc::new(FakeVault::default()),
    };
    assert_eq!(
        request_access_with(&deps).await.unwrap(),
        AccessState::Denied
    );
    assert_eq!(denied.request_count(), 0);
}

#[tokio::test]
async fn one_meeting_on_the_mac_and_in_a_link_is_listed_once() {
    let (base, _server) = serve_sequence(vec![http_response(
        "200 OK",
        &[],
        &feed("review@northwind"),
    )])
    .await;
    let id = new_link_id();
    let vault = Arc::new(FakeVault::holding(&id, &format!("{base}/basic.ics")));
    let mut store = FakeStore::with(AccessState::Granted);
    let mut raw = raw_event("e1", "cal-work", START_MS);
    raw.external_id = Some("review@northwind".to_string());
    store.events = vec![raw];
    let listing = within_bound(events_with(
        vec![mac(), link(&id)],
        day(),
        &deps(store, vault),
    ))
    .await;
    assert_eq!(listing.failed_sources, vec![]);
    assert_eq!(listing.items.len(), 1);
    assert_eq!(listing.items[0].source_id, "mac");
}

#[tokio::test]
async fn a_failing_source_is_reported_and_the_others_still_list() {
    let (base, _server) =
        serve_sequence(vec![http_response("200 OK", &[], &feed("sync@acme"))]).await;
    let good = new_link_id();
    let missing = new_link_id();
    let vault = Arc::new(FakeVault::holding(&good, &format!("{base}/basic.ics")));
    let listing = within_bound(events_with(
        vec![mac(), link(&missing), link(&good), link("not-an-id")],
        day(),
        &deps(FakeStore::with(AccessState::Denied), vault),
    ))
    .await;
    let kinds: Vec<(&str, &str)> = listing
        .failed_sources
        .iter()
        .map(|failure| (failure.source_id.as_str(), failure.kind.as_str()))
        .collect();
    assert_eq!(
        kinds,
        vec![
            ("mac", "no_access"),
            (missing.as_str(), "keychain"),
            ("not-an-id", "refused")
        ]
    );
    assert_eq!(listing.items.len(), 1);
    assert_eq!(listing.items[0].uid, "sync@acme");
}

#[tokio::test]
async fn a_link_read_once_is_served_from_memory_for_the_next_range() {
    let (base, server) =
        serve_sequence(vec![http_response("200 OK", &[], &feed("plan@cascadia"))]).await;
    let id = new_link_id();
    let vault = Arc::new(FakeVault::holding(&id, &format!("{base}/basic.ics")));
    let deps = deps(FakeStore::with(AccessState::Unsupported), vault);
    let first = within_bound(calendars_with(vec![link(&id)], &deps)).await;
    assert_eq!(first.items[0].title, "Northwind team");
    let second = within_bound(events_with(vec![link(&id)], day(), &deps)).await;
    assert_eq!(second.items.len(), 1);
    assert_eq!(server.await.unwrap().len(), 1);
}

#[tokio::test]
async fn adding_a_link_reads_it_first_then_keeps_it_in_the_keychain() {
    let (base, _server) =
        serve_sequence(vec![http_response("200 OK", &[], &feed("one@harborline"))]).await;
    let vault = Arc::new(FakeVault::default());
    let deps = deps(FakeStore::with(AccessState::Unsupported), vault.clone());
    let added = within_bound(add_link_with(
        "  ",
        &format!("{base}/private-8f2c/basic.ics"),
        &deps,
    ))
    .await
    .unwrap();
    assert_eq!(added.host, "127.0.0.1");
    assert_eq!(added.label, "127.0.0.1");
    assert_eq!(
        vault.keys(),
        vec![format!("goodboy.calendar.ics.{}", added.id)]
    );
    let stored = vault
        .entries
        .lock()
        .unwrap()
        .values()
        .next()
        .cloned()
        .unwrap();
    assert!(stored.ends_with("/private-8f2c/basic.ics"));
    let serialized = serde_json::to_string(&added).unwrap();
    assert!(!serialized.contains("private-8f2c"));

    let listing = within_bound(events_with(vec![link(&added.id)], day(), &deps)).await;
    assert_eq!(listing.items.len(), 1);

    remove_link_with(&added.id, &deps).await.unwrap();
    assert!(vault.keys().is_empty());
}

#[tokio::test]
async fn a_link_that_is_not_https_or_not_a_calendar_is_never_kept() {
    let vault = Arc::new(FakeVault::default());
    let deps = deps(FakeStore::with(AccessState::Unsupported), vault.clone());
    let refused = add_link_with(
        "Northwind",
        "http://calendar.northwind.example/basic.ics",
        &deps,
    )
    .await
    .unwrap_err();
    assert!(matches!(refused, CalendarError::Refused(_)));

    let (base, _server) =
        serve_sequence(vec![http_response("200 OK", &[], "<html>sign in</html>")]).await;
    let parse = within_bound(add_link_with(
        "Northwind",
        &format!("{base}/basic.ics"),
        &deps,
    ))
    .await
    .unwrap_err();
    assert!(matches!(parse, CalendarError::Parse(_)));
    assert!(vault.keys().is_empty());
}

#[tokio::test]
async fn a_locked_keychain_keeps_nothing_and_says_so() {
    let (base, _server) =
        serve_sequence(vec![http_response("200 OK", &[], &feed("locked@acme"))]).await;
    let vault = Arc::new(FakeVault {
        is_locked: true,
        ..FakeVault::default()
    });
    let deps = deps(FakeStore::with(AccessState::Unsupported), vault.clone());
    let error = within_bound(add_link_with("Acme", &format!("{base}/basic.ics"), &deps))
        .await
        .unwrap_err();
    assert!(matches!(error, CalendarError::Keychain(_)));
    assert!(vault.keys().is_empty());
}

#[tokio::test]
async fn removing_refuses_an_id_goodboy_did_not_make() {
    let deps = deps(
        FakeStore::with(AccessState::Unsupported),
        Arc::new(FakeVault::default()),
    );
    assert!(matches!(
        remove_link_with("goodboy.credential.x", &deps).await,
        Err(CalendarError::Refused(_))
    ));
}

#[test]
fn the_commands_are_registered_and_none_reads_the_link_back() {
    let lib = include_str!("../../lib.rs");
    for command in [
        "calendar::commands::calendar_access_state",
        "calendar::commands::calendar_request_access",
        "calendar::commands::calendar_list_calendars",
        "calendar::commands::calendar_list_events",
        "calendar::commands::calendar_ics_add",
        "calendar::commands::calendar_ics_remove",
        "calendar::commands::calendar_contacts_access_state",
        "calendar::commands::calendar_contacts_request_access",
        "calendar::commands::calendar_guest_photos",
    ] {
        assert!(lib.contains(command), "{command}");
    }
    assert!(!lib.contains("calendar_ics_read"));
}

fn contact_deps(book: Arc<FakeBook>) -> ContactDeps {
    ContactDeps {
        book,
        cache: Arc::new(PhotoCache::default()),
    }
}

fn photos_request(event_id: &str) -> GuestPhotosRequest {
    GuestPhotosRequest {
        source_id: "mac".to_string(),
        event_id: event_id.to_string(),
        start: 1_000,
        end: 2_000,
    }
}

#[tokio::test]
async fn contacts_are_asked_once_on_a_request_and_never_by_a_read() {
    let book = Arc::new(FakeBook::with(AccessState::NotDetermined));
    let deps = contact_deps(book.clone());
    assert_eq!(
        contacts_access_with(&deps).await.unwrap(),
        AccessState::NotDetermined
    );
    assert_eq!(book.request_count(), 0);
    assert!(matches!(
        guest_photos_with(photos_request("mac:abc:1000"), &deps).await,
        Err(CalendarError::NoAccess)
    ));
    assert_eq!(book.request_count(), 0);
    assert_eq!(
        request_contacts_access_with(&deps).await.unwrap(),
        AccessState::Granted
    );
    assert_eq!(book.request_count(), 1);
}

#[tokio::test]
async fn a_refusal_never_prompts_again_and_reads_nothing() {
    let book = Arc::new(FakeBook::with(AccessState::Denied));
    let deps = contact_deps(book.clone());
    assert_eq!(
        request_contacts_access_with(&deps).await.unwrap(),
        AccessState::Denied
    );
    assert!(matches!(
        guest_photos_with(photos_request("mac:abc:1000"), &deps).await,
        Err(CalendarError::NoAccess)
    ));
    assert_eq!((book.request_count(), book.read_count()), (0, 0));
}

#[tokio::test]
async fn granted_contacts_return_photos_for_the_event_asked_for() {
    let mut fake = FakeBook::with(AccessState::Granted);
    fake.photos = vec![jpeg("Ana Acme")];
    let book = Arc::new(fake);
    let deps = contact_deps(book.clone());
    let found = guest_photos_with(photos_request("mac:abc:1000"), &deps)
        .await
        .unwrap();
    assert_eq!(found.len(), 1);
    assert_eq!(found[0].name, "Ana Acme");
    assert!(found[0].photo.starts_with("data:image/jpeg;base64,"));
    guest_photos_with(photos_request("mac:abc:1000"), &deps)
        .await
        .unwrap();
    assert_eq!(book.read_count(), 1);
}

fn hostile_feed(line: &str) -> String {
    format!(
        "BEGIN:VCALENDAR\r\nBEGIN:VTIMEZONE\r\nTZID:Cascadia/Odd\r\nBEGIN:STANDARD\r\nDTSTART:19700101T000000\r\nTZOFFSETFROM:+0000\r\nTZOFFSETTO:+0é0\r\nEND:STANDARD\r\nEND:VTIMEZONE\r\nBEGIN:VEVENT\r\nUID:odd@cascadia\r\n{line}\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n"
    )
}

#[tokio::test]
async fn a_feed_with_letters_where_digits_belong_never_takes_the_good_one_along() {
    for line in [
        "DTSTART:202é101",
        "DTSTART:20261127T1é000",
        "DTSTART:20261127T100000Z\r\nRRULE:FREQ=WEEKLY;BYDAY=1€",
        "DTSTART:20261127T100000Z\r\nRRULE:FREQ=WEEKLY;BYDAY=-2147483648MO",
        "DTSTART:20261127T100000Z\r\nRRULE:FREQ=MONTHLY;BYMONTHDAY=-2147483648",
        "DTSTART:20261127T100000Z\r\nRRULE:FREQ=YEARLY;INTERVAL=4294967295;BYDAY=MO",
        "DTSTART:20261127T100000Z\r\nDURATION:PT9000000000000000000S",
        "DTSTART;VALUE=DATE:20261127\r\nDURATION:PT9000000000000000000S\r\nRRULE:FREQ=DAILY",
    ] {
        let (base, _server) = serve_sequence(vec![
            http_response("200 OK", &[], &hostile_feed(line)),
            http_response("200 OK", &[], &feed("sync@acme")),
        ])
        .await;
        let (bad, good) = (new_link_id(), new_link_id());
        let vault = Arc::new(FakeVault::default());
        for id in [&bad, &good] {
            vault
                .save(&key_of(id).unwrap(), &format!("{base}/basic.ics"))
                .unwrap();
        }
        let listing = within_bound(events_with(
            vec![link(&bad), link(&good)],
            day(),
            &deps(FakeStore::with(AccessState::Unsupported), vault),
        ))
        .await;
        assert_eq!(listing.failed_sources, vec![], "{line}");
        assert!(
            listing.items.iter().any(|event| event.uid == "sync@acme"),
            "{line}"
        );
    }
}

#[tokio::test]
async fn a_body_that_failed_is_not_read_again_until_the_feed_changes() {
    let sign_in = || http_response("200 OK", &[], "<html>sign in</html>");
    let (base, server) = serve_sequence(vec![
        sign_in(),
        sign_in(),
        http_response("200 OK", &[], &feed("back@acme")),
    ])
    .await;
    let id = new_link_id();
    let vault = Arc::new(FakeVault::holding(&id, &format!("{base}/basic.ics")));
    let deps = deps(FakeStore::with(AccessState::Unsupported), vault);
    let reads = Arc::new(std::sync::atomic::AtomicUsize::new(0));
    let counted = reads.clone();
    let failing: Reader<CalendarEvent> = Arc::new(move |_| {
        counted.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
        panic!("a crafted feed");
    });
    let first = within_bound(events_with(vec![link(&id)], day(), &deps)).await;
    assert_eq!(first.failed_sources[0].kind, "parse");
    let second = within_bound(read_link(&id, &deps, &failing)).await;
    assert!(matches!(second, Err(CalendarError::Parse(_))));
    assert_eq!(reads.load(std::sync::atomic::Ordering::SeqCst), 0);
    let third = within_bound(events_with(vec![link(&id)], day(), &deps)).await;
    assert_eq!(third.items[0].uid, "back@acme");
    assert_eq!(server.await.unwrap().len(), 3);
}

#[tokio::test]
async fn a_reader_that_panics_is_one_failed_calendar_in_plain_words() {
    let (base, _server) =
        serve_sequence(vec![http_response("200 OK", &[], &feed("sync@acme"))]).await;
    let id = new_link_id();
    let vault = Arc::new(FakeVault::holding(&id, &format!("{base}/basic.ics")));
    let deps = deps(FakeStore::with(AccessState::Unsupported), vault);
    let panicking: Reader<CalendarEvent> = Arc::new(|_| panic!("a crafted feed"));
    let listing = within_bound(listing(vec![link(&id)], &deps, panicking)).await;
    assert_eq!(listing.failed_sources[0].kind, "failed");
    assert_eq!(
        listing.failed_sources[0].message,
        "the link sent a broken calendar"
    );
}
