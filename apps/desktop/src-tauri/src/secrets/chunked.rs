use super::SecretError;

pub(super) const WINDOWS_BLOB_BYTES: usize = 2560;

const MARKER: &str = "goodboy-chunked-secret:";
const GENERATIONS: [char; 2] = ['a', 'b'];

pub(super) struct Store {
    pub(super) read: fn(&str) -> Result<Option<String>, SecretError>,
    pub(super) write: fn(&str, &str) -> Result<(), SecretError>,
    pub(super) remove: fn(&str) -> Result<(), SecretError>,
}

struct Marker {
    generation: char,
    count: usize,
}

impl Marker {
    fn parse(stored: &str) -> Option<Self> {
        let (generation, count) = stored.strip_prefix(MARKER)?.split_once(':')?;
        let generation = generation.parse().ok()?;
        if !GENERATIONS.contains(&generation) {
            return None;
        }
        Some(Self {
            generation,
            count: count.parse().ok()?,
        })
    }

    fn text(&self) -> String {
        format!("{MARKER}{}:{}", self.generation, self.count)
    }
}

fn blob_width(character: char) -> usize {
    (character.len_utf16() * 2).max(character.len_utf8())
}

pub(super) fn blob_size(value: &str) -> usize {
    value.chars().map(blob_width).sum()
}

fn part_key(key: &str, generation: char, index: usize) -> String {
    format!("{key}.part-{generation}{index}")
}

fn parts_of(value: &str, units: usize) -> Vec<String> {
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

fn sweep(store: &Store, key: &str, generation: char) -> Result<(), SecretError> {
    let mut count = 0;
    while (store.read)(&part_key(key, generation, count + 1))?.is_some() {
        count += 1;
    }
    for index in (1..=count).rev() {
        (store.remove)(&part_key(key, generation, index))?;
    }
    Ok(())
}

fn sweep_all_but(store: &Store, key: &str, in_use: Option<char>) {
    for generation in GENERATIONS {
        if Some(generation) == in_use {
            continue;
        }
        if let Err(error) = sweep(store, key, generation) {
            log::warn!("[secrets] parts of a replaced secret are still stored: {error}");
        }
    }
}

pub(super) fn read(store: &Store, key: &str) -> Result<Option<String>, SecretError> {
    let Some(stored) = (store.read)(key)? else {
        return Ok(None);
    };
    let Some(marker) = Marker::parse(&stored) else {
        return Ok(Some(stored));
    };
    let mut value = String::new();
    for index in 1..=marker.count {
        let part = (store.read)(&part_key(key, marker.generation, index))?
            .ok_or(SecretError::Incomplete(index))?;
        value.push_str(&part);
    }
    Ok(Some(value))
}

fn write_parts(
    store: &Store,
    key: &str,
    generation: char,
    parts: &[String],
) -> Result<(), SecretError> {
    for (index, part) in parts.iter().enumerate() {
        (store.write)(&part_key(key, generation, index + 1), part)?;
    }
    let marker = Marker {
        generation,
        count: parts.len(),
    };
    (store.write)(key, &marker.text())
}

fn free_generation(current: Option<Marker>) -> char {
    let [first, second] = GENERATIONS;
    match current {
        Some(marker) if marker.generation == first => second,
        _ => first,
    }
}

pub(super) fn set(store: &Store, key: &str, value: &str, units: usize) -> Result<(), SecretError> {
    let current = (store.read)(key)?.as_deref().and_then(Marker::parse);
    if blob_size(value) <= units && !value.starts_with(MARKER) {
        (store.write)(key, value)?;
        sweep_all_but(store, key, None);
        return Ok(());
    }
    let generation = free_generation(current);
    sweep(store, key, generation)?;
    write_parts(store, key, generation, &parts_of(value, units))?;
    sweep_all_but(store, key, Some(generation));
    Ok(())
}

pub(super) fn clear(store: &Store, key: &str) -> Result<(), SecretError> {
    (store.remove)(key)?;
    for generation in GENERATIONS {
        sweep(store, key, generation)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests;

#[cfg(all(test, windows))]
mod keyring_tests;
