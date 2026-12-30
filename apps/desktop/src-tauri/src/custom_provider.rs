use crate::util::MessageError;
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::collections::HashSet;
use std::time::Duration;

pub const KEY_ENV: &str = "GOODBOY_CUSTOM_PROVIDER_KEY";
pub(crate) const CONFIG_ENV: &str = "OPENCODE_CONFIG_CONTENT";
const MAX_MODELS: usize = 2000;
const MAX_MODEL_ID: usize = 200;
const MAX_LIST_MB: usize = 8;
const MAX_LIST_BYTES: usize = MAX_LIST_MB * 1024 * 1024;
const OTHER_KEY: &str = "goodboy-connection-check";
const KEY_WORDS: [&str; 2] = ["api key", "api_key"];
const ID_MAX: usize = 64;
const NOT_FOR_TEXT: [&str; 9] = [
    "embedding",
    "evaluation",
    "extraction",
    "image",
    "realtime",
    "reranking",
    "speech",
    "transcription",
    "video",
];
const NAMES_THE_INPUT_TOO: [&str; 2] = ["image", "video"];

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomRun {
    pub provider_id: String,
    pub name: String,
    pub base_url: String,
    pub models: Vec<CustomRunModel>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomRunModel {
    pub id: String,
    pub label: String,
    pub input_per_mtok: Option<f64>,
    pub output_per_mtok: Option<f64>,
}

pub fn is_local_host(host: &str) -> bool {
    host == "localhost" || host == "127.0.0.1" || host == "[::1]" || host.ends_with(".localhost")
}

pub fn checked_base_url(raw: &str) -> Result<reqwest::Url, &'static str> {
    let url = reqwest::Url::parse(raw.trim()).map_err(|_| "that is not a web address")?;
    if !url.username().is_empty() || url.password().is_some() {
        return Err("leave the key out of the address");
    }
    if url.query().is_some() || url.fragment().is_some() {
        return Err("use the base address only, without a query");
    }
    let host = url.host_str();
    let secure = url.scheme() == "https";
    let local_http = url.scheme() == "http" && host.is_some_and(is_local_host);
    if !secure && !local_http {
        return Err("use https, or http on localhost only");
    }
    Ok(url)
}

fn endpoint_url(base: &reqwest::Url, path: &str) -> String {
    format!(
        "{}/{}",
        base.as_str().trim_end_matches('/'),
        path.trim_start_matches('/')
    )
}

#[derive(Debug, Serialize, PartialEq)]
pub struct ProbedModel {
    pub id: String,
}

#[derive(Debug, PartialEq)]
pub struct ProbedList {
    pub models: Vec<ProbedModel>,
    pub total: usize,
}

#[derive(Debug, Serialize, PartialEq)]
#[serde(
    rename_all = "camelCase",
    rename_all_fields = "camelCase",
    tag = "kind"
)]
pub enum ProbeResult {
    Ok {
        host: String,
        models: Vec<ProbedModel>,
        total: usize,
        is_key_checked: bool,
    },
    TooLarge {
        host: String,
        limit_mb: usize,
    },
    Refused {
        host: String,
        status: u16,
    },
    Unreachable {
        host: String,
    },
    BadAnswer {
        host: String,
    },
    InvalidUrl {
        reason: String,
    },
}

fn says_not_for_text(item: &serde_json::Value) -> bool {
    let kind = item
        .get("type")
        .and_then(serde_json::Value::as_str)
        .unwrap_or("");
    let writes_text = item
        .get("modalities")
        .and_then(|modalities| modalities.get("output")?.as_array())
        .filter(|output| !output.is_empty())
        .map(|output| output.iter().any(|kind| kind.as_str() == Some("text")));
    match writes_text {
        Some(true) => NOT_FOR_TEXT.contains(&kind) && !NAMES_THE_INPUT_TOO.contains(&kind),
        Some(false) => true,
        None => NOT_FOR_TEXT.contains(&kind),
    }
}

pub fn parse_models(body: &str) -> Option<ProbedList> {
    let value: serde_json::Value = serde_json::from_str(body).ok()?;
    let items = value.get("data")?.as_array()?;
    let mut listed = HashSet::new();
    let ids: Vec<&str> = items
        .iter()
        .filter(|item| !says_not_for_text(item))
        .filter_map(|item| item.get("id")?.as_str())
        .filter(|id| !id.is_empty() && listed.insert(*id))
        .collect();
    let mut models: Vec<ProbedModel> = ids
        .iter()
        .filter(|id| id.len() <= MAX_MODEL_ID)
        .map(|id| ProbedModel { id: id.to_string() })
        .take(MAX_MODELS)
        .collect();
    models.sort_by(|a, b| a.id.cmp(&b.id));
    Some(ProbedList {
        models,
        total: ids.len(),
    })
}

enum ListBody {
    Whole(String),
    TooLarge,
    Broken,
}

async fn read_list(mut response: reqwest::Response) -> ListBody {
    if response
        .content_length()
        .is_some_and(|length| length > MAX_LIST_BYTES as u64)
    {
        return ListBody::TooLarge;
    }
    let mut bytes = Vec::new();
    loop {
        let Ok(chunk) = response.chunk().await else {
            return ListBody::Broken;
        };
        let Some(chunk) = chunk else {
            return ListBody::Whole(String::from_utf8_lossy(&bytes).into_owned());
        };
        if bytes.len() + chunk.len() > MAX_LIST_BYTES {
            return ListBody::TooLarge;
        }
        bytes.extend_from_slice(&chunk);
    }
}

async fn is_about_the_key(response: reqwest::Response) -> bool {
    let ListBody::Whole(body) = read_list(response).await else {
        return false;
    };
    let said = body.to_lowercase();
    KEY_WORDS.iter().any(|words| said.contains(words))
}

async fn refuses_another_key(client: &reqwest::Client, list_url: &str) -> bool {
    let answer = client
        .get(list_url)
        .header("authorization", format!("Bearer {OTHER_KEY}"))
        .send()
        .await;
    let Ok(response) = answer else {
        return false;
    };
    match response.status().as_u16() {
        401 | 403 => true,
        400 => is_about_the_key(response).await,
        _ => false,
    }
}

fn host_of(url: &reqwest::Url) -> String {
    url.host_str().unwrap_or("").to_string()
}

#[tauri::command]
pub async fn custom_provider_probe(
    base_url: String,
    api_key: String,
    key_path: Option<String>,
    models_path: Option<String>,
) -> Result<ProbeResult, MessageError> {
    let base = match checked_base_url(&base_url) {
        Ok(url) => url,
        Err(reason) => {
            return Ok(ProbeResult::InvalidUrl {
                reason: reason.to_string(),
            })
        }
    };
    let host = host_of(&base);
    let Ok(client) = reqwest::Client::builder()
        .timeout(Duration::from_secs(10))
        .redirect(reqwest::redirect::Policy::none())
        .build()
    else {
        return Ok(ProbeResult::Unreachable { host });
    };
    let bearer = format!("Bearer {}", api_key.trim());
    let list_url = endpoint_url(&base, models_path.as_deref().unwrap_or("/models"));
    let has_key_address = key_path.is_some();
    let models_request = client.get(&list_url);
    let models_request = match key_path {
        Some(path) => {
            let checked = client
                .get(endpoint_url(&base, &path))
                .header("authorization", &bearer)
                .send()
                .await;
            let Ok(checked) = checked else {
                return Ok(ProbeResult::Unreachable { host });
            };
            let status = checked.status().as_u16();
            if !(200..=299).contains(&status) {
                return Ok(ProbeResult::Refused { host, status });
            }
            models_request
        }
        None => models_request.header("authorization", &bearer),
    };
    let Ok(response) = models_request.send().await else {
        return Ok(ProbeResult::Unreachable { host });
    };
    let status = response.status().as_u16();
    if !(200..=299).contains(&status) {
        return Ok(ProbeResult::Refused { host, status });
    }
    let body = match read_list(response).await {
        ListBody::Whole(body) => body,
        ListBody::TooLarge => {
            return Ok(ProbeResult::TooLarge {
                host,
                limit_mb: MAX_LIST_MB,
            })
        }
        ListBody::Broken => return Ok(ProbeResult::BadAnswer { host }),
    };
    let Some(ProbedList { models, total }) = parse_models(&body) else {
        return Ok(ProbeResult::BadAnswer { host });
    };
    let is_key_checked = has_key_address || refuses_another_key(&client, &list_url).await;
    Ok(ProbeResult::Ok {
        host,
        models,
        total,
        is_key_checked,
    })
}

pub fn opencode_provider_id(provider_id: &str) -> String {
    format!("custom-{provider_id}")
}

fn is_safe_id(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= ID_MAX
        && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
}

pub fn config_json(run: &CustomRun) -> Option<String> {
    if !is_safe_id(&run.provider_id) {
        return None;
    }
    let base = checked_base_url(&run.base_url).ok()?;
    let mut models = serde_json::Map::new();
    for model in &run.models {
        let mut entry = serde_json::Map::new();
        entry.insert("name".into(), json!(model.label));
        if let (Some(input), Some(output)) = (model.input_per_mtok, model.output_per_mtok) {
            entry.insert("cost".into(), json!({ "input": input, "output": output }));
        }
        models.insert(model.id.clone(), serde_json::Value::Object(entry));
    }
    let config = json!({
        "provider": {
            opencode_provider_id(&run.provider_id): {
                "npm": "@ai-sdk/openai-compatible",
                "name": run.name,
                "options": {
                    "baseURL": base.as_str().trim_end_matches('/'),
                    "apiKey": format!("{{env:{KEY_ENV}}}"),
                },
                "models": models,
            }
        }
    });
    Some(config.to_string())
}

pub fn env_for(run: &CustomRun) -> Vec<(String, String)> {
    let Some(config) = config_json(run) else {
        return Vec::new();
    };
    let mut env = vec![(CONFIG_ENV.to_string(), config)];
    if let Ok(Some(secret)) =
        crate::secrets::read(&format!("provider_credential.{}", run.provider_id))
    {
        env.push((KEY_ENV.to_string(), secret));
    }
    env
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::TcpListener;

    fn run() -> CustomRun {
        CustomRun {
            provider_id: "prov-harborline".to_string(),
            name: "Harborline gateway".to_string(),
            base_url: "https://llm.harborline.dev/v1/".to_string(),
            models: vec![
                CustomRunModel {
                    id: "harbor-large".to_string(),
                    label: "harbor-large".to_string(),
                    input_per_mtok: Some(3.0),
                    output_per_mtok: Some(15.0),
                },
                CustomRunModel {
                    id: "harbor-coder".to_string(),
                    label: "Coder".to_string(),
                    input_per_mtok: None,
                    output_per_mtok: None,
                },
            ],
        }
    }

    #[test]
    fn https_and_local_http_pass_and_the_rest_do_not() {
        assert!(checked_base_url("https://llm.harborline.dev/v1").is_ok());
        assert!(checked_base_url("http://localhost:11434/v1").is_ok());
        assert!(checked_base_url("http://127.0.0.1:8080").is_ok());
        assert!(checked_base_url("http://[::1]:8080/v1").is_ok());
        assert!(checked_base_url("http://llm.harborline.dev/v1").is_err());
        assert!(checked_base_url("ftp://localhost/v1").is_err());
        assert!(checked_base_url("https://user:pw@llm.harborline.dev").is_err());
        assert!(checked_base_url("https://llm.harborline.dev/v1?key=abc").is_err());
        assert!(checked_base_url("not a url").is_err());
    }

    #[test]
    fn the_models_answer_is_read_sorted_and_deduplicated() {
        let body = r#"{"data":[{"id":"b"},{"id":"a"},{"id":"a"},{"nope":1},{"id":""}]}"#;
        let ids: Vec<String> = parse_models(body)
            .expect("models")
            .models
            .into_iter()
            .map(|m| m.id)
            .collect();
        assert_eq!(ids, vec!["a", "b"]);
        assert!(parse_models("<html>").is_none());
        assert!(parse_models(r#"{"data":"x"}"#).is_none());
    }

    const HOSTILE_FLAG: &str = "GOODBOY_TEST_HOSTILE_ANSWER";
    const HOSTILE_TEST: &str =
        "custom_provider::tests::an_answer_nested_to_overflow_the_stack_is_refused";
    const HOSTILE_LAYERS: usize = 400;

    fn hostile_answer() -> String {
        (0..HOSTILE_LAYERS).fold("1".to_string(), |nested, _| {
            let text = format!("{}{nested}{}", "[".repeat(120), "]".repeat(120))
                .replace('\\', "\\u005c")
                .replace('"', "\\u0022");
            format!(r#"{{"$serde_json::private::RawValue":"{text}"}}"#)
        })
    }

    #[test]
    fn an_answer_nested_to_overflow_the_stack_is_refused() {
        if std::env::var_os(HOSTILE_FLAG).is_some() {
            assert!(parse_models(&hostile_answer()).is_none());
            return;
        }
        let exe = std::env::current_exe().expect("test executable");
        let child = std::process::Command::new(exe)
            .args(["--exact", HOSTILE_TEST, "--test-threads=1"])
            .env(HOSTILE_FLAG, "1")
            .output()
            .expect("the child process");
        let told = String::from_utf8_lossy(&child.stdout);
        assert!(child.status.success(), "{:?}", child.status);
        assert!(told.contains("1 passed"), "{told}");
    }

    #[test]
    fn the_config_names_the_key_variable_and_never_holds_a_key() {
        let config = config_json(&run()).expect("config");
        let value: serde_json::Value = serde_json::from_str(&config).expect("json");
        let provider = &value["provider"]["custom-prov-harborline"];
        assert_eq!(provider["npm"], "@ai-sdk/openai-compatible");
        assert_eq!(
            provider["options"]["baseURL"],
            "https://llm.harborline.dev/v1"
        );
        assert_eq!(provider["options"]["apiKey"], format!("{{env:{KEY_ENV}}}"));
        assert_eq!(provider["models"]["harbor-large"]["cost"]["input"], 3.0);
        assert!(provider["models"]["harbor-coder"].get("cost").is_none());
    }

    #[test]
    fn an_unsafe_id_or_url_builds_no_config() {
        let mut bad_id = run();
        bad_id.provider_id = "../x".to_string();
        assert!(config_json(&bad_id).is_none());
        let mut bad_url = run();
        bad_url.base_url = "http://llm.harborline.dev".to_string();
        assert!(config_json(&bad_url).is_none());
    }

    async fn serve_once(status_line: &'static str, body: &'static str) -> String {
        let listener = TcpListener::bind("127.0.0.1:0").await.expect("bind");
        let port = listener.local_addr().expect("addr").port();
        tokio::spawn(async move {
            let (mut socket, _) = listener.accept().await.expect("accept");
            let mut buffer = vec![0u8; 4096];
            let _ = socket.read(&mut buffer).await;
            let reply = format!(
                "HTTP/1.1 {status_line}\r\ncontent-type: application/json\r\ncontent-length: {}\r\nconnection: close\r\n\r\n{body}",
                body.len()
            );
            let _ = socket.write_all(reply.as_bytes()).await;
        });
        format!("http://127.0.0.1:{port}/v1")
    }

    #[tokio::test]
    async fn the_probe_lists_the_models_the_service_answers_with() {
        let url = serve_once("200 OK", r#"{"data":[{"id":"harbor-large"}]}"#).await;
        let result = custom_provider_probe(url, "sk-test".to_string(), None, None)
            .await
            .expect("probe");
        assert_eq!(
            result,
            ProbeResult::Ok {
                host: "127.0.0.1".to_string(),
                models: vec![ProbedModel {
                    id: "harbor-large".to_string()
                }],
                total: 1,
                is_key_checked: false,
            }
        );
    }

    #[tokio::test]
    async fn a_refused_key_reports_the_status_and_the_host_only() {
        let url = serve_once("401 Unauthorized", r#"{"error":"sk-test is wrong"}"#).await;
        let result = custom_provider_probe(url, "sk-test".to_string(), None, None)
            .await
            .expect("probe");
        assert_eq!(
            result,
            ProbeResult::Refused {
                host: "127.0.0.1".to_string(),
                status: 401
            }
        );
        let text = serde_json::to_string(&result).expect("json");
        assert!(!text.contains("sk-test"));
    }

    async fn serve_each(
        replies: Vec<(&'static str, &'static str)>,
    ) -> (String, tokio::sync::mpsc::UnboundedReceiver<String>) {
        let listener = TcpListener::bind("127.0.0.1:0").await.expect("bind");
        let port = listener.local_addr().expect("addr").port();
        let (seen, requests) = tokio::sync::mpsc::unbounded_channel();
        tokio::spawn(async move {
            for (status_line, body) in replies {
                let (mut socket, _) = listener.accept().await.expect("accept");
                let mut buffer = vec![0u8; 4096];
                let read = socket.read(&mut buffer).await.expect("read");
                seen.send(String::from_utf8_lossy(&buffer[..read]).into_owned())
                    .expect("record");
                let reply = format!(
                    "HTTP/1.1 {status_line}\r\ncontent-type: application/json\r\ncontent-length: {}\r\nconnection: close\r\n\r\n{body}",
                    body.len()
                );
                socket.write_all(reply.as_bytes()).await.expect("reply");
            }
        });
        (format!("http://127.0.0.1:{port}/v1"), requests)
    }

    async fn probe_public_catalog(url: String) -> ProbeResult {
        custom_provider_probe(
            url,
            "sk-test".to_string(),
            Some("/key".to_string()),
            Some("/models?output_modalities=text".to_string()),
        )
        .await
        .expect("probe")
    }

    #[tokio::test]
    async fn a_public_list_is_read_without_the_key_once_the_key_passed() {
        let (url, mut requests) = serve_each(vec![
            ("200 OK", r#"{"data":{}}"#),
            ("200 OK", r#"{"data":[{"id":"harbor-large"}]}"#),
        ])
        .await;
        let result = probe_public_catalog(url).await;
        assert!(matches!(result, ProbeResult::Ok { models, .. } if models.len() == 1));
        let checked = requests.recv().await.expect("key check");
        assert!(checked.starts_with("GET /v1/key HTTP/1.1"), "{checked}");
        assert!(checked.contains("authorization: Bearer sk-test"));
        let listed = requests.recv().await.expect("model list");
        assert!(
            listed.starts_with("GET /v1/models?output_modalities=text HTTP/1.1"),
            "{listed}"
        );
        assert!(!listed.contains("sk-test"));
    }

    #[tokio::test]
    async fn a_key_address_that_redirects_is_not_followed_and_proves_nothing() {
        let elsewhere = TcpListener::bind("127.0.0.1:0").await.expect("bind");
        let target = elsewhere.local_addr().expect("address");
        let listener = TcpListener::bind("127.0.0.1:0").await.expect("bind");
        let address = listener.local_addr().expect("address");
        let server = tokio::spawn(async move {
            let (mut socket, _) = listener.accept().await.expect("accept");
            let mut buffer = [0u8; 2048];
            let read = socket.read(&mut buffer).await.expect("read");
            let answer = format!(
                "HTTP/1.1 307 Temporary Redirect\r\nlocation: http://{target}/credits\r\ncontent-length: 0\r\nconnection: close\r\n\r\n"
            );
            socket.write_all(answer.as_bytes()).await.expect("write");
            String::from_utf8_lossy(&buffer[..read]).into_owned()
        });
        let result = custom_provider_probe(
            format!("http://{address}/v1"),
            "acme-test-key".to_string(),
            Some("/credits".to_string()),
            Some("/models".to_string()),
        )
        .await
        .expect("a result");
        assert_eq!(
            result,
            ProbeResult::Refused {
                host: "127.0.0.1".to_string(),
                status: 307
            }
        );
        assert!(server
            .await
            .expect("request")
            .starts_with("GET /v1/credits"));
        let reached = tokio::time::timeout(Duration::from_millis(200), elsewhere.accept()).await;
        assert!(reached.is_err());
    }

    #[tokio::test]
    async fn a_refused_key_never_reads_the_public_list() {
        let (url, mut requests) = serve_each(vec![
            ("401 Unauthorized", r#"{"error":"sk-test is wrong"}"#),
            ("200 OK", r#"{"data":[{"id":"harbor-large"}]}"#),
        ])
        .await;
        let result = probe_public_catalog(url).await;
        assert_eq!(
            result,
            ProbeResult::Refused {
                host: "127.0.0.1".to_string(),
                status: 401
            }
        );
        assert!(requests.recv().await.is_some());
        assert!(requests.try_recv().is_err());
    }

    #[test]
    fn a_catalog_of_a_thousand_models_is_read_whole() {
        let items: Vec<serde_json::Value> = (0..1000)
            .map(|n| json!({ "id": format!("harbor-{n:04}") }))
            .collect();
        let body = json!({ "data": items }).to_string();
        assert_eq!(parse_models(&body).expect("models").models.len(), 1000);
    }

    #[tokio::test]
    async fn an_insecure_address_is_refused_before_any_request() {
        let result = custom_provider_probe(
            "http://llm.harborline.dev/v1".to_string(),
            "sk-test".to_string(),
            None,
            None,
        )
        .await
        .expect("probe");
        assert!(matches!(result, ProbeResult::InvalidUrl { .. }));
    }

    const LISTED: &str = r#"{"data":[{"id":"harbor-large"}]}"#;

    async fn probe_custom_api(url: String) -> serde_json::Value {
        let result = custom_provider_probe(url, "sk-test".to_string(), None, None)
            .await
            .expect("probe");
        serde_json::to_value(&result).expect("json")
    }

    #[tokio::test]
    async fn a_list_that_opens_with_any_key_leaves_the_key_unchecked() {
        let (url, mut requests) = serve_each(vec![("200 OK", LISTED), ("200 OK", LISTED)]).await;
        let result = probe_custom_api(url).await;
        assert_eq!(result["kind"], "ok");
        assert_eq!(result["isKeyChecked"], false);
        let listed = requests.recv().await.expect("model list");
        assert!(listed.contains("authorization: Bearer sk-test"));
        let compared = requests.recv().await.expect("comparison");
        assert!(compared.starts_with("GET /v1/models HTTP/1.1"));
        assert!(compared.contains("authorization: Bearer "));
        assert!(!compared.contains("sk-test"));
    }

    #[tokio::test]
    async fn a_list_that_refuses_another_key_proves_the_key() {
        for (refusal, said) in [
            (
                "400 Bad Request",
                r#"{"error":"Incorrect API key provided"}"#,
            ),
            ("401 Unauthorized", "{}"),
            ("403 Forbidden", "{}"),
        ] {
            let (url, _requests) = serve_each(vec![("200 OK", LISTED), (refusal, said)]).await;
            let result = probe_custom_api(url).await;
            assert_eq!(result["isKeyChecked"], true, "{refusal}");
        }
    }

    #[tokio::test]
    async fn a_bad_request_that_names_no_key_leaves_the_key_unchecked() {
        let refusal = ("400 Bad Request", r#"{"error":"Unknown query"}"#);
        let (url, _requests) = serve_each(vec![("200 OK", LISTED), refusal]).await;
        assert_eq!(probe_custom_api(url).await["isKeyChecked"], false);
    }

    #[tokio::test]
    async fn a_service_that_fails_the_comparison_leaves_the_key_unchecked() {
        for failure in ["302 Found", "429 Too Many Requests", "503 Unavailable"] {
            let (url, _requests) = serve_each(vec![("200 OK", LISTED), (failure, "{}")]).await;
            let result = probe_custom_api(url).await;
            assert_eq!(result["isKeyChecked"], false, "{failure}");
        }
        let gone = serve_once("200 OK", LISTED).await;
        assert_eq!(probe_custom_api(gone).await["isKeyChecked"], false);
    }

    #[tokio::test]
    async fn a_key_with_its_own_address_is_checked_there() {
        let (url, _requests) = serve_each(vec![("200 OK", "{}"), ("200 OK", LISTED)]).await;
        let result = serde_json::to_value(probe_public_catalog(url).await).expect("json");
        assert_eq!(result["isKeyChecked"], true);
    }

    const LIMIT_BYTES: usize = 8 * 1024 * 1024;

    async fn serve_sized(size: usize, is_size_told: bool) -> String {
        let listener = TcpListener::bind("127.0.0.1:0").await.expect("bind");
        let port = listener.local_addr().expect("addr").port();
        tokio::spawn(async move {
            let (mut socket, _) = listener.accept().await.expect("accept");
            let mut buffer = vec![0u8; 4096];
            let _ = socket.read(&mut buffer).await;
            let told = match is_size_told {
                true => format!("content-length: {size}\r\n"),
                false => String::new(),
            };
            let head = format!("HTTP/1.1 200 OK\r\n{told}connection: close\r\n\r\n");
            let _ = socket.write_all(head.as_bytes()).await;
            let mut body = LISTED.as_bytes().to_vec();
            body.resize(size, b' ');
            let _ = socket.write_all(&body).await;
        });
        format!("http://127.0.0.1:{port}/v1")
    }

    #[tokio::test]
    async fn a_list_over_the_size_limit_is_stopped_and_named() {
        for is_size_told in [true, false] {
            let url = serve_sized(LIMIT_BYTES + 1, is_size_told).await;
            assert_eq!(
                probe_custom_api(url).await,
                json!({ "kind": "tooLarge", "host": "127.0.0.1", "limitMb": 8 })
            );
        }
    }

    #[tokio::test]
    async fn a_list_at_the_size_limit_is_read() {
        let url = serve_sized(LIMIT_BYTES, false).await;
        assert_eq!(probe_custom_api(url).await["kind"], "ok");
    }

    async fn probe_items(items: Vec<serde_json::Value>) -> serde_json::Value {
        let body = json!({ "data": items }).to_string();
        probe_custom_api(serve_once("200 OK", body.leak()).await).await
    }

    #[tokio::test]
    async fn a_list_over_the_row_limit_says_how_many_the_service_has() {
        let items = (0..2400).map(|n| json!({ "id": format!("harbor-{n:04}") }));
        let result = probe_items(items.collect()).await;
        assert_eq!(result["models"].as_array().expect("models").len(), 2000);
        assert_eq!(result["total"], 2400);
    }

    #[tokio::test]
    async fn an_entry_that_says_it_is_not_for_text_is_neither_offered_nor_counted() {
        let mut items: Vec<serde_json::Value> = [
            "embedding",
            "evaluation",
            "extraction",
            "image",
            "realtime",
            "reranking",
            "speech",
            "transcription",
            "video",
        ]
        .iter()
        .map(|kind| json!({ "id": format!("harbor/{kind}"), "type": kind }))
        .collect();
        items.push(json!({ "id": "harbor/paint", "modalities": { "output": ["image"] } }));
        items.push(json!({ "id": "harbor/large", "type": "language" }));
        let result = probe_items(items).await;
        assert_eq!(result["models"], json!([{ "id": "harbor/large" }]));
        assert_eq!(result["total"], 1);
    }

    #[test]
    fn an_entry_that_does_not_say_what_it_is_for_is_offered() {
        let body = json!({ "data": [
            { "id": "a" },
            { "id": "b", "type": "model" },
            { "id": "c", "type": 7, "modalities": "text" },
            { "id": "d", "modalities": { "output": [] } },
            { "id": "e", "type": "language", "modalities": { "output": ["text", "image"] } }
        ] });
        assert_eq!(
            parse_models(&body.to_string())
                .expect("models")
                .models
                .len(),
            5
        );
    }

    #[test]
    fn a_kind_that_names_what_goes_in_is_offered_when_text_comes_out() {
        let body = json!({ "data": [
            { "id": "harbor/look", "type": "image", "modalities": { "output": ["text"] } },
            { "id": "harbor/watch", "type": "video", "modalities": { "output": ["text", "image"] } },
            { "id": "harbor/paint", "type": "image", "modalities": { "output": ["image"] } },
            { "id": "harbor/film", "type": "video" },
            { "id": "harbor/hear", "type": "transcription", "modalities": { "output": ["text"] } }
        ] });
        let ids: Vec<String> = parse_models(&body.to_string())
            .expect("models")
            .models
            .into_iter()
            .map(|model| model.id)
            .collect();
        assert_eq!(ids, vec!["harbor/look", "harbor/watch"]);
    }

    #[tokio::test]
    async fn the_total_counts_a_repeat_once_and_an_id_too_long_to_show() {
        let long = "x".repeat(MAX_MODEL_ID + 1);
        let ids = ["a", "a", "", long.as_str()];
        let result = probe_items(ids.map(|id| json!({ "id": id })).to_vec()).await;
        assert_eq!(result["models"], json!([{ "id": "a" }]));
        assert_eq!(result["total"], 2);
    }

    #[tokio::test]
    async fn a_repeat_never_pushes_a_model_out_of_the_shown_rows() {
        let mut items = vec![json!({ "id": "a" }); MAX_MODELS];
        items.push(json!({ "id": "b" }));
        let result = probe_items(items).await;
        assert_eq!(result["models"], json!([{ "id": "a" }, { "id": "b" }]));
    }
}
