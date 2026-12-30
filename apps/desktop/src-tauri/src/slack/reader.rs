mod look;
mod notes;
mod person;
#[cfg(test)]
mod private_tests;
pub(crate) mod public;
#[cfg(test)]
mod public_tests;
mod room;
#[cfg(test)]
mod tests;
mod wire;
mod world;

use std::collections::HashMap;
use std::sync::{Arc, Mutex};

use tauri::{AppHandle, Manager, State, Window};

use super::line::Line;
use super::{SlackConnection, SlackError};
use crate::util::lock_or_recover;
use person::{Key, PersonReader};
use room::next_revision;
use wire::{SlackPerson, TeamSnapshot};
use world::{AppWorld, World};

type PersonKey = (String, String);

struct Shown {
    workspace: String,
    person: PersonKey,
}

#[derive(Default)]
struct Watched {
    asks: HashMap<String, u64>,
    shown: HashMap<String, Shown>,
    readers: HashMap<PersonKey, Arc<PersonReader>>,
}

#[derive(Default)]
pub struct SlackReaders(Mutex<Watched>);

struct Watch {
    person: SlackPerson,
    started: Option<Arc<PersonReader>>,
}

impl Watched {
    fn reader_of_workspace(&self, workspace_id: &str) -> Option<Arc<PersonReader>> {
        self.shown
            .values()
            .find(|shown| shown.workspace == workspace_id)
            .and_then(|shown| self.readers.get(&shown.person))
            .cloned()
    }

    fn workspaces_of(&self, person: &PersonKey) -> Vec<String> {
        let mut workspaces: Vec<String> = self
            .shown
            .values()
            .filter(|shown| shown.person == *person)
            .map(|shown| shown.workspace.clone())
            .collect();
        workspaces.sort();
        workspaces.dedup();
        workspaces
    }
}

impl SlackReaders {
    fn ask_of(&self, window: &str) -> u64 {
        let mut watched = lock_or_recover(&self.0);
        let ask = watched.asks.entry(window.to_string()).or_default();
        *ask += 1;
        *ask
    }

    fn show(&self, window: &str, ask: u64, shown: Option<Shown>) {
        let changed: Vec<(Arc<PersonReader>, Vec<String>)> = {
            let mut watched = lock_or_recover(&self.0);
            if watched.asks.get(window) != Some(&ask) {
                return;
            }
            let now = shown.as_ref().map(|shown| shown.person.clone());
            let before = match shown {
                Some(shown) => watched.shown.insert(window.to_string(), shown),
                None => watched.shown.remove(window),
            };
            let left = before
                .map(|before| before.person)
                .filter(|person| Some(person) != now.as_ref());
            now.into_iter()
                .chain(left)
                .filter_map(|person| {
                    let reader = watched.readers.get(&person)?;
                    Some((Arc::clone(reader), watched.workspaces_of(&person)))
                })
                .collect()
        };
        for (reader, workspaces) in changed {
            reader.serve(workspaces);
        }
    }

    fn reader_for(
        &self,
        person: SlackConnection,
        world: &Arc<dyn World>,
    ) -> Option<Arc<PersonReader>> {
        let key = (person.team_id.clone(), person.user_id.clone());
        let mut watched = lock_or_recover(&self.0);
        if watched.readers.contains_key(&key) {
            return None;
        }
        let reader = Arc::new(PersonReader::new(person, Arc::clone(world)));
        watched.readers.insert(key, Arc::clone(&reader));
        Some(reader)
    }

    async fn watch(
        &self,
        world: &Arc<dyn World>,
        window: &str,
        workspace_id: Option<String>,
    ) -> Result<Option<Watch>, SlackError> {
        let ask = self.ask_of(window);
        let Some(workspace) = workspace_id else {
            self.show(window, ask, None);
            return Ok(None);
        };
        let asked = next_revision();
        let (person, learned) = match person_of(world.as_ref(), &workspace).await {
            Ok(known) => known,
            Err(error) => {
                self.show(window, ask, None);
                return Err(error);
            }
        };
        let watch = Watch {
            person: SlackPerson {
                team_id: person.team_id.clone(),
                user_id: person.user_id.clone(),
            },
            started: self.reader_for(person.clone(), world),
        };
        let key = (person.team_id, person.user_id);
        let shown = Shown {
            workspace: workspace.clone(),
            person: key.clone(),
        };
        self.show(window, ask, Some(shown));
        let reader = lock_or_recover(&self.0).readers.get(&key).cloned();
        if let Some(reader) = reader {
            reader.learn(&workspace, learned, asked);
        }
        Ok(Some(watch))
    }

    fn open_thread(&self, window: &str, workspace_id: &str, thread: Option<(String, String)>) {
        let (reader, others) = {
            let watched = lock_or_recover(&self.0);
            let reader = watched.reader_of_workspace(workspace_id);
            let others: Vec<Arc<PersonReader>> = watched.readers.values().cloned().collect();
            (reader, others)
        };
        for other in others {
            other.open_thread(window, None);
        }
        if let (Some(reader), Some(thread)) = (reader, thread) {
            reader.open_thread(window, Some(thread));
        }
    }

    fn leave(&self, window: &str) {
        let ask = self.ask_of(window);
        for reader in self.all() {
            reader.open_thread(window, None);
        }
        self.show(window, ask, None);
        lock_or_recover(&self.0).asks.remove(window);
    }

    fn all(&self) -> Vec<Arc<PersonReader>> {
        lock_or_recover(&self.0).readers.values().cloned().collect()
    }

    fn snapshot(&self, workspace_id: &str, channel_id: Option<&str>) -> Option<TeamSnapshot> {
        let reader = lock_or_recover(&self.0).reader_of_workspace(workspace_id)?;
        Some(reader.snapshot(workspace_id, channel_id))
    }
}

async fn person_of(
    world: &dyn World,
    workspace_id: &str,
) -> Result<(SlackConnection, Key), SlackError> {
    let line = Line::of_reader(
        world.base(),
        world.token_of(workspace_id)?,
        Arc::clone(&world.desk().pace),
    );
    let person = line.person().await?;
    if person.team_id.is_empty() {
        return Err(SlackError::InvalidShape(
            "slack answered auth.test without a workspace".to_string(),
        ));
    }
    let key = Key {
        mark: line.pace().mark_of(&line.token),
        rights: line.rights(),
    };
    Ok((person, key))
}

pub(crate) fn announce(app: &AppHandle, channel_id: &str) {
    for reader in app.state::<SlackReaders>().all() {
        reader.announce(channel_id);
    }
}

pub(crate) fn window_came_front(app: &AppHandle) {
    for reader in app.state::<SlackReaders>().all() {
        reader.wake();
    }
}

pub(crate) fn window_left(app: &AppHandle, window: &str) {
    app.state::<SlackReaders>().leave(window);
}

#[tauri::command]
pub async fn slack_reader_watch(
    app: AppHandle,
    window: Window,
    workspace_id: Option<String>,
    readers: State<'_, SlackReaders>,
) -> Result<Option<SlackPerson>, SlackError> {
    let world: Arc<dyn World> = Arc::new(AppWorld::new(app));
    let Some(watch) = readers.watch(&world, window.label(), workspace_id).await? else {
        return Ok(None);
    };
    if let Some(reader) = watch.started {
        tauri::async_runtime::spawn(reader.run());
    }
    Ok(Some(watch.person))
}

#[tauri::command]
pub async fn slack_reader_open_thread(
    window: Window,
    workspace_id: String,
    channel_id: String,
    thread_ts: Option<String>,
    readers: State<'_, SlackReaders>,
) -> Result<(), SlackError> {
    let thread = thread_ts.map(|thread_ts| (channel_id, thread_ts));
    readers.open_thread(window.label(), &workspace_id, thread);
    Ok(())
}

#[tauri::command]
pub async fn slack_snapshot(
    workspace_id: String,
    channel_id: Option<String>,
    readers: State<'_, SlackReaders>,
) -> Result<Option<TeamSnapshot>, SlackError> {
    Ok(readers.snapshot(&workspace_id, channel_id.as_deref()))
}
