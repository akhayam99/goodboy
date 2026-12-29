use std::sync::Arc;
use std::time::Duration;

use tauri::async_runtime::JoinHandle;
use tokio::io::{AsyncReadExt, AsyncWriteExt};

use crate::proc::windows_pipe::{fresh_name, Caller, Listener};

const FREE_ENDS: usize = 4;
const TIME_TO_READ: Duration = Duration::from_secs(5);

pub(super) struct Door {
    address: String,
    ends: Vec<JoinHandle<()>>,
}

async fn hand_over(mut caller: Caller, line: &str) {
    if caller.stream.write_all(line.as_bytes()).await.is_err() {
        return;
    }
    let until_it_hangs_up = caller.stream.read_u8();
    let _ = tokio::time::timeout(TIME_TO_READ, until_it_hangs_up).await;
}

async fn answer_everyone(mut listener: Listener, line: Arc<str>) {
    loop {
        match listener.next().await {
            Ok(Some(caller)) => hand_over(caller, &line).await,
            Ok(None) => {}
            Err(error) => {
                log::warn!("[git] token_pipe_lost reason={error}");
                return;
            }
        }
    }
}

impl Door {
    pub(super) fn open(line: String) -> std::io::Result<Self> {
        let runtime = tauri::async_runtime::handle();
        let _inside = runtime.inner().enter();
        let name = fresh_name("git");
        let first = Listener::open(name.clone())?;
        let mut listeners = (1..FREE_ENDS)
            .map(|_| first.beside())
            .collect::<std::io::Result<Vec<Listener>>>()?;
        listeners.push(first);
        let line: Arc<str> = line.into();
        Ok(Self {
            address: name.to_string_lossy().replace('\\', "/"),
            ends: listeners
                .into_iter()
                .map(|listener| runtime.spawn(answer_everyone(listener, Arc::clone(&line))))
                .collect(),
        })
    }

    pub(super) fn address(&self) -> String {
        self.address.clone()
    }
}

impl Drop for Door {
    fn drop(&mut self) {
        self.ends.iter().for_each(JoinHandle::abort);
    }
}
