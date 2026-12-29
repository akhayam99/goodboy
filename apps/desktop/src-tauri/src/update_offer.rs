use tauri::plugin::TauriPlugin;
use tauri::Runtime;
use tauri_plugin_updater::{Builder, Config, RemoteRelease};

#[cfg(windows)]
fn entry_that_may_be_missing() -> Option<String> {
    tauri_plugin_updater::target()
}

#[cfg(not(windows))]
fn entry_that_may_be_missing() -> Option<String> {
    None
}

fn has_entry(release: &RemoteRelease, target: Option<&str>) -> bool {
    target.is_none_or(|target| release.download_url(target).is_ok())
}

fn plugin_for<R: Runtime>(target: Option<String>) -> TauriPlugin<R, Config> {
    Builder::new()
        .default_version_comparator(move |installed, release| {
            release.version > installed && has_entry(&release, target.as_deref())
        })
        .build()
}

pub(crate) fn plugin<R: Runtime>() -> TauriPlugin<R, Config> {
    plugin_for(entry_that_may_be_missing())
}

#[cfg(test)]
mod tests {
    use std::io::{Read, Write};
    use std::net::TcpListener;

    use serde_json::{json, Value};
    use tauri::test::{mock_builder, mock_context, noop_assets, MockRuntime};
    use tauri_plugin_updater::{Error, Update, UpdaterExt};

    use super::*;

    const WINDOWS: &str = "windows-x86_64";
    const MAC: &str = "darwin-aarch64";

    fn list(version: &str, targets: &[&str]) -> Value {
        let entry =
            json!({ "signature": "c2lnbmVk", "url": "https://harborline.test/ledger-core" });
        let platforms: serde_json::Map<String, Value> = targets
            .iter()
            .map(|target| (target.to_string(), entry.clone()))
            .collect();
        json!({ "version": version, "notes": "", "platforms": platforms })
    }

    fn serve(list: &Value) -> String {
        let listener = TcpListener::bind("127.0.0.1:0").expect("a port");
        let address = listener.local_addr().expect("an address");
        let body = list.to_string();
        std::thread::spawn(move || {
            let (mut stream, _) = listener.accept().expect("a question");
            let _ = stream.read(&mut [0_u8; 4096]);
            let head = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\n",
                body.len()
            );
            let _ = stream.write_all(format!("{head}Connection: close\r\n\r\n{body}").as_bytes());
        });
        format!("http://{address}/latest.json")
    }

    fn check(
        plugin: TauriPlugin<MockRuntime, Config>,
        target: &str,
        list: &Value,
    ) -> Result<Option<Update>, Error> {
        let mut context = mock_context(noop_assets());
        context.package_info_mut().version = "0.71.0".parse().expect("a version");
        context.config_mut().plugins.0.insert(
            "updater".to_string(),
            json!({ "pubkey": "", "endpoints": [] }),
        );
        let app = mock_builder()
            .plugin(plugin)
            .build(context)
            .expect("an app");
        let endpoint = serve(list).parse().expect("an address");
        let updater = app
            .updater_builder()
            .target(target)
            .endpoints(vec![endpoint])?
            .build()?;
        tauri::async_runtime::block_on(updater.check())
    }

    fn on_windows() -> TauriPlugin<MockRuntime, Config> {
        plugin_for(Some(WINDOWS.to_string()))
    }

    #[test]
    fn a_newer_release_without_a_windows_file_reads_as_up_to_date() {
        let found = check(on_windows(), WINDOWS, &list("0.72.0", &[MAC]));

        assert!(found.expect("no error").is_none());
    }

    #[test]
    fn a_newer_release_with_a_windows_file_is_offered() {
        let found = check(on_windows(), WINDOWS, &list("0.72.0", &[MAC, WINDOWS]));

        let update = found.expect("no error").expect("an update");
        assert_eq!(update.version, "0.72.0");
    }

    #[test]
    fn a_release_that_is_not_newer_is_never_offered() {
        for version in ["0.71.0", "0.70.9"] {
            let found = check(on_windows(), WINDOWS, &list(version, &[MAC, WINDOWS]));

            assert!(found.expect("no error").is_none(), "{version}");
        }
    }

    #[test]
    fn elsewhere_a_missing_file_stays_an_error() {
        let found = check(plugin_for(None), MAC, &list("0.72.0", &[WINDOWS]));

        assert!(found.is_err());
    }
}
