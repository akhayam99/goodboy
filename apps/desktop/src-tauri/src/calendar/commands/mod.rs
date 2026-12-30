use std::collections::HashSet;
use std::sync::{Arc, OnceLock};

use super::error::{CalendarError, KEY_STORE};
use super::event::{
    AccessState, CalendarEvent, CalendarInfo, GuestPhoto, GuestPhotosRequest, IcsLink, Listing,
    SourceFailure, SourceKind, SourceRef,
};
use super::eventkit::{EventKitSource, EventStore, NativeStore};
use super::fetch::{
    checked_link, failure_of, fetch_body, forget_body, fresh_body, host_of, remember_body,
    remember_failure,
};
use super::guest_photos::{
    photos_of, request_contacts_access, ContactBook, NativeBook, PhotoCache,
};
use super::ics_source::IcsSource;
use super::source::{dedupe, CalendarSource, Range};
use super::vault::{key_of, new_link_id, Keychain, LinkVault};
use crate::util::now_ms;

pub(crate) struct Deps {
    pub store: Arc<dyn EventStore + Send + Sync>,
    pub vault: Arc<dyn LinkVault>,
}

pub(crate) struct ContactDeps {
    pub book: Arc<dyn ContactBook + Send + Sync>,
    pub cache: Arc<PhotoCache>,
}

fn native() -> Deps {
    Deps {
        store: Arc::new(NativeStore),
        vault: Arc::new(Keychain),
    }
}

fn native_contacts() -> ContactDeps {
    static CACHE: OnceLock<Arc<PhotoCache>> = OnceLock::new();
    ContactDeps {
        book: Arc::new(NativeBook),
        cache: CACHE.get_or_init(Arc::default).clone(),
    }
}

async fn blocking<T, Work>(work: Work) -> Result<T, CalendarError>
where
    T: Send + 'static,
    Work: FnOnce() -> T + Send + 'static,
{
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|error| CalendarError::Failed(error.to_string()))
}

fn missing_link() -> CalendarError {
    CalendarError::Keychain(format!(
        "the link for this calendar is missing from {KEY_STORE}"
    ))
}

type Reader<T> = Arc<dyn Fn(&dyn CalendarSource) -> Result<Vec<T>, CalendarError> + Send + Sync>;

async fn read_body<T: Send + 'static>(
    id: &str,
    host: &str,
    body: &Arc<str>,
    read: &Reader<T>,
) -> Result<Vec<T>, CalendarError> {
    let (id, host, body, read) = (id.to_string(), host.to_string(), body.clone(), read.clone());
    blocking(move || read(&IcsSource::parse(&id, &host, &body)?))
        .await
        .unwrap_or_else(|_| {
            Err(CalendarError::Failed(
                "the link sent a broken calendar".to_string(),
            ))
        })
}

async fn read_link<T: Send + 'static>(
    id: &str,
    deps: &Deps,
    read: &Reader<T>,
) -> Result<Vec<T>, CalendarError> {
    let key = key_of(id)?;
    let vault = deps.vault.clone();
    let link = blocking(move || vault.read(&key))
        .await??
        .ok_or_else(missing_link)?;
    let url = checked_link(&link)?;
    let host = host_of(&url);
    let now = now_ms();
    if let Some(body) = fresh_body(id, now) {
        return read_body(id, &host, &body, read).await;
    }
    let body: Arc<str> = fetch_body(&url).await?.into();
    if let Some(error) = failure_of(id, &body) {
        return Err(error);
    }
    let found = read_body(id, &host, &body, read).await;
    match &found {
        Ok(_) => remember_body(id, body, now),
        Err(error) => remember_failure(id, &body, error),
    }
    found
}

async fn read_one<T: Send + 'static>(
    source: &SourceRef,
    deps: &Deps,
    read: &Reader<T>,
) -> Result<Vec<T>, CalendarError> {
    if source.kind == SourceKind::Ics {
        return read_link(&source.id, deps, read).await;
    }
    let store = deps.store.clone();
    let source_id = source.id.clone();
    let read = read.clone();
    blocking(move || {
        read(&EventKitSource {
            source_id: &source_id,
            store: &*store,
        })
    })
    .await?
}

async fn listing<T: Send + 'static>(
    sources: Vec<SourceRef>,
    deps: &Deps,
    read: Reader<T>,
) -> Listing<T> {
    let mut seen = HashSet::new();
    let mut items = Vec::new();
    let mut failed_sources = Vec::new();
    for source in sources {
        if !seen.insert(source.id.clone()) {
            continue;
        }
        match read_one(&source, deps, &read).await {
            Ok(found) => items.extend(found),
            Err(error) => failed_sources.push(SourceFailure {
                source_id: source.id,
                kind: error.kind().to_string(),
                message: error.to_string(),
            }),
        }
    }
    Listing {
        items,
        failed_sources,
    }
}

pub(crate) async fn calendars_with(sources: Vec<SourceRef>, deps: &Deps) -> Listing<CalendarInfo> {
    listing(
        sources,
        deps,
        Arc::new(|source: &dyn CalendarSource| source.calendars()),
    )
    .await
}

pub(crate) async fn events_with(
    sources: Vec<SourceRef>,
    range: Range,
    deps: &Deps,
) -> Listing<CalendarEvent> {
    let found = listing(
        sources,
        deps,
        Arc::new(move |source: &dyn CalendarSource| source.events(range)),
    )
    .await;
    Listing {
        items: dedupe(found.items),
        failed_sources: found.failed_sources,
    }
}

pub(crate) async fn request_access_with(deps: &Deps) -> Result<AccessState, CalendarError> {
    let store = deps.store.clone();
    blocking(move || match store.access() {
        AccessState::NotDetermined => store.request_access(),
        known => known,
    })
    .await
}

pub(crate) async fn contacts_access_with(deps: &ContactDeps) -> Result<AccessState, CalendarError> {
    let book = deps.book.clone();
    blocking(move || book.access()).await
}

pub(crate) async fn request_contacts_access_with(
    deps: &ContactDeps,
) -> Result<AccessState, CalendarError> {
    let book = deps.book.clone();
    blocking(move || request_contacts_access(&*book)).await
}

pub(crate) async fn guest_photos_with(
    request: GuestPhotosRequest,
    deps: &ContactDeps,
) -> Result<Vec<GuestPhoto>, CalendarError> {
    let book = deps.book.clone();
    let cache = deps.cache.clone();
    blocking(move || photos_of(&request, &*book, &cache)).await?
}

pub(crate) async fn add_link_with(
    label: &str,
    link: &str,
    deps: &Deps,
) -> Result<IcsLink, CalendarError> {
    let url = checked_link(link)?;
    let host = host_of(&url);
    let id = new_link_id();
    let body: Arc<str> = fetch_body(&url).await?.into();
    let calendars: Reader<CalendarInfo> = Arc::new(|source| source.calendars());
    read_body(&id, &host, &body, &calendars).await?;
    let key = key_of(&id)?;
    let vault = deps.vault.clone();
    let saved = url.to_string();
    blocking(move || vault.save(&key, &saved)).await??;
    remember_body(&id, body, now_ms());
    let label = label.trim();
    Ok(IcsLink {
        label: match label.is_empty() {
            true => host.clone(),
            false => label.to_string(),
        },
        id,
        host,
    })
}

pub(crate) async fn remove_link_with(id: &str, deps: &Deps) -> Result<(), CalendarError> {
    let key = key_of(id)?;
    let vault = deps.vault.clone();
    blocking(move || vault.forget(&key)).await??;
    forget_body(id);
    Ok(())
}

#[tauri::command]
pub async fn calendar_access_state() -> Result<AccessState, CalendarError> {
    let store = native().store;
    blocking(move || store.access()).await
}

#[tauri::command]
pub async fn calendar_request_access() -> Result<AccessState, CalendarError> {
    request_access_with(&native()).await
}

#[tauri::command]
pub async fn calendar_list_calendars(
    sources: Vec<SourceRef>,
) -> Result<Listing<CalendarInfo>, CalendarError> {
    Ok(calendars_with(sources, &native()).await)
}

#[tauri::command]
pub async fn calendar_list_events(
    sources: Vec<SourceRef>,
    from: i64,
    to: i64,
) -> Result<Listing<CalendarEvent>, CalendarError> {
    let range = Range::checked(from, to)?;
    Ok(events_with(sources, range, &native()).await)
}

#[tauri::command]
pub async fn calendar_contacts_access_state() -> Result<AccessState, CalendarError> {
    contacts_access_with(&native_contacts()).await
}

#[tauri::command]
pub async fn calendar_contacts_request_access() -> Result<AccessState, CalendarError> {
    request_contacts_access_with(&native_contacts()).await
}

#[tauri::command]
pub async fn calendar_guest_photos(
    request: GuestPhotosRequest,
) -> Result<Vec<GuestPhoto>, CalendarError> {
    guest_photos_with(request, &native_contacts()).await
}

#[tauri::command]
pub async fn calendar_ics_add(label: String, url: String) -> Result<IcsLink, CalendarError> {
    add_link_with(&label, &url, &native()).await
}

#[tauri::command]
pub async fn calendar_ics_remove(id: String) -> Result<(), CalendarError> {
    remove_link_with(&id, &native()).await
}

#[cfg(test)]
mod tests;
