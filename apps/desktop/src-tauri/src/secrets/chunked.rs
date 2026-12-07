use super::SecretError;

pub(super) const WINDOWS_BLOB_BYTES: usize = 2560;

fn blob_width(character: char) -> usize {
    (character.len_utf16() * 2).max(character.len_utf8())
}

pub(super) fn blob_size(value: &str) -> usize {
    value.chars().map(blob_width).sum()
}

const MARKER: &str = "goodboy-chunked-secret:v1:";

pub(super) struct Store {
    pub(super) read: fn(&str) -> Result<Option<String>, SecretError>,
    pub(super) write: fn(&str, &str) -> Result<(), SecretError>,
    pub(super) remove: fn(&str) -> Result<(), SecretError>,
}

fn part_key(key: &str, index: usize) -> String {
    format!("{key}.part{index}")
}

fn part_count(stored: Option<&str>) -> usize {
    stored
        .and_then(|value| value.strip_prefix(MARKER))
        .and_then(|count| count.parse::<usize>().ok())
        .unwrap_or(0)
}

pub(super) fn parts_of(value: &str, units: usize) -> Vec<String> {
    let mut parts = Vec::new();
    let mut current = String::new();
    let mut used = 0;
    for character in value.chars() {
        let width = blob_width(character);
        if used + width > units {
            parts.push(std::mem::take(&mut current));
            used = 0;
        }
        current.push(character);
        used += width;
    }
    if !current.is_empty() {
        parts.push(current);
    }
    parts
}

fn drop_parts(store: &Store, key: &str, from: usize, to: usize) -> Result<(), SecretError> {
    for index in from..=to {
        (store.remove)(&part_key(key, index))?;
    }
    Ok(())
}

pub(super) fn read(store: &Store, key: &str) -> Result<Option<String>, SecretError> {
    let Some(stored) = (store.read)(key)? else {
        return Ok(None);
    };
    let count = part_count(Some(&stored));
    if count == 0 {
        return Ok(Some(stored));
    }
    let mut value = String::new();
    for index in 1..=count {
        let part = (store.read)(&part_key(key, index))?.ok_or(SecretError::Incomplete(index))?;
        value.push_str(&part);
    }
    Ok(Some(value))
}

pub(super) fn set(store: &Store, key: &str, value: &str, units: usize) -> Result<(), SecretError> {
    let old = part_count((store.read)(key).ok().flatten().as_deref());
    if blob_size(value) <= units && !value.starts_with(MARKER) {
        (store.write)(key, value)?;
        return drop_parts(store, key, 1, old);
    }
    let parts = parts_of(value, units);
    for (index, part) in parts.iter().enumerate() {
        (store.write)(&part_key(key, index + 1), part)?;
    }
    (store.write)(key, &format!("{MARKER}{}", parts.len()))?;
    drop_parts(store, key, parts.len() + 1, old)
}

pub(super) fn clear(store: &Store, key: &str) -> Result<(), SecretError> {
    let old = part_count((store.read)(key).ok().flatten().as_deref());
    (store.remove)(key)?;
    drop_parts(store, key, 1, old)
}

#[cfg(test)]
mod tests;

#[cfg(all(test, windows))]
mod keyring_tests;
