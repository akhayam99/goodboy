use std::time::{Duration, Instant};

use super::adapter::{millis, VoiceWarmOutcome};
use super::{ask, drop_proc, prepare, start_proc, AskParams, StartProcParams, VoiceWarmRegistry};
use super::{Prepared, VoiceWarmStartArgs};
use crate::providers::spec::spec_of;
use crate::summarize::{run_summarize, SummarizeArgs};

const SYSTEM_PROMPT: &str = "You are a voice command router. Answer with exactly one line of JSON and nothing else, shaped {\"say\":\"<short reply>\"}.";

const MESSAGES: [&str; 5] = [
    "open the payments-api project",
    "apri il workspace Harborline",
    "mergia la PR di ledger-core",
    "what is running on notify-relay",
    "manda un messaggio al Lead: Northwind e pronto",
];

const ASK_BUDGET: Duration = Duration::from_secs(90);

struct ProbeConfig {
    providers: Vec<String>,
    rounds: usize,
}

struct ProviderRun<'a> {
    provider_id: &'a str,
    model: &'a str,
    rounds: usize,
}

#[derive(Default)]
struct Timings {
    warm_start: Option<u64>,
    warm_totals: Vec<u64>,
    oneshot_totals: Vec<u64>,
}

fn config_of_env() -> Option<ProbeConfig> {
    if std::env::var("VOICE_WARM_LIVE").as_deref() != Ok("1") {
        return None;
    }
    let providers = std::env::var("VOICE_WARM_LIVE_PROVIDERS")
        .unwrap_or_default()
        .split(',')
        .map(|id| id.trim().to_string())
        .filter(|id| !id.is_empty())
        .collect();
    let rounds = std::env::var("VOICE_WARM_LIVE_ROUNDS")
        .ok()
        .and_then(|value| value.parse::<usize>().ok())
        .filter(|value| *value > 0)
        .unwrap_or(3);
    Some(ProbeConfig { providers, rounds })
}

fn default_model_of(provider_id: &str) -> Option<&'static str> {
    match provider_id {
        "anthropic" => Some("sonnet"),
        _ => None,
    }
}

fn model_of(provider_id: &str) -> Option<String> {
    let key = format!(
        "VOICE_WARM_LIVE_MODEL_{}",
        provider_id.to_uppercase().replace('-', "_")
    );
    std::env::var(key)
        .ok()
        .filter(|model| !model.trim().is_empty())
        .or_else(|| default_model_of(provider_id).map(str::to_string))
}

fn p50(values: &[u64]) -> Option<u64> {
    if values.is_empty() {
        return None;
    }
    let mut sorted = values.to_vec();
    sorted.sort_unstable();
    Some(sorted[sorted.len() / 2])
}

fn short(text: &str) -> String {
    text.replace(['\n', '\r'], " ").chars().take(80).collect()
}

fn message_of(round: usize) -> &'static str {
    MESSAGES[round % MESSAGES.len()]
}

fn probe_warm(
    ProviderRun {
        provider_id,
        model,
        rounds,
    }: &ProviderRun<'_>,
    timings: &mut Timings,
) -> Result<(), String> {
    let binary = spec_of(provider_id)
        .ok_or_else(|| format!("unknown provider {provider_id}"))?
        .binary
        .to_string();
    let registry = VoiceWarmRegistry::new();
    let began = Instant::now();
    let process_id = prepare(&VoiceWarmStartArgs {
        provider_id: provider_id.to_string(),
        model: model.to_string(),
        binary,
        system_prompt: SYSTEM_PROMPT.to_string(),
        effort: None,
    })
    .map_err(|error| error.to_string())
    .and_then(|Prepared { command, adapter }| {
        start_proc(StartProcParams {
            registry: &registry,
            command,
            adapter,
        })
        .map_err(|error| error.to_string())
    })?;
    let start_ms = millis(began.elapsed());
    timings.warm_start = Some(start_ms);
    println!("warm {provider_id} start {start_ms}ms");
    for round in 0..*rounds {
        let reply = ask(AskParams {
            registry: &registry,
            process_id: &process_id,
            user_message: message_of(round),
            budget: ASK_BUDGET,
            run_id: None,
        });
        println!(
            "warm {provider_id} round {} first {}ms total {}ms outcome {:?} error {} answer {}",
            round + 1,
            reply.first_byte_ms,
            reply.total_ms,
            reply.outcome,
            reply.is_error,
            short(&reply.text),
        );
        if reply.outcome != VoiceWarmOutcome::Answered {
            drop_proc(&registry, &process_id);
            return Err(format!("round {} ended {:?}", round + 1, reply.outcome));
        }
        timings.warm_totals.push(reply.total_ms);
    }
    drop_proc(&registry, &process_id);
    Ok(())
}

fn probe_oneshot(
    ProviderRun {
        provider_id,
        model,
        rounds,
    }: &ProviderRun<'_>,
    timings: &mut Timings,
) -> Result<(), String> {
    let binary = spec_of(provider_id)
        .ok_or_else(|| format!("unknown provider {provider_id}"))?
        .binary
        .to_string();
    let registry = VoiceWarmRegistry::new();
    for round in 0..*rounds {
        let began = Instant::now();
        let output = run_summarize(
            &registry.live,
            &SummarizeArgs {
                provider_id: provider_id.to_string(),
                model: model.to_string(),
                binary: binary.clone(),
                user_message: message_of(round).to_string(),
                system_prompt: SYSTEM_PROMPT.to_string(),
                working_dir: None,
                effort: None,
                run_id: None,
                custom_run: None,
            },
            &[],
        )
        .map_err(|error| error.to_string())?;
        let total_ms = millis(began.elapsed());
        let exit = output
            .exit_code
            .map_or("none".to_string(), |code| code.to_string());
        println!(
            "oneshot {provider_id} round {} total {total_ms}ms exit {exit} timedout {} answer {}",
            round + 1,
            output.is_timed_out,
            short(&output.stdout),
        );
        if output.exit_code != Some(0) {
            return Err(format!("one-shot round {} exit {exit}", round + 1));
        }
        timings.oneshot_totals.push(total_ms);
    }
    Ok(())
}

fn summary_of(provider_id: &str, timings: &Timings) -> String {
    let show = |value: Option<u64>| value.map_or("n/a".to_string(), |ms| format!("{ms}ms"));
    let warm = p50(&timings.warm_totals);
    let oneshot = p50(&timings.oneshot_totals);
    let saved = match (warm, oneshot) {
        (Some(warm), Some(oneshot)) => format!("{}ms", i128::from(oneshot) - i128::from(warm)),
        _ => "n/a".to_string(),
    };
    format!(
        "summary {provider_id} warm start {} warm total p50 {} oneshot total p50 {} saved per round {saved}",
        show(timings.warm_start),
        show(warm),
        show(oneshot),
    )
}

#[test]
#[ignore = "calls real models, run with VOICE_WARM_LIVE=1 and --ignored"]
fn live_probe_warm_against_oneshot() {
    let Some(config) = config_of_env() else {
        println!("voice warm live probe skipped, VOICE_WARM_LIVE is not 1");
        return;
    };
    if config.providers.is_empty() {
        println!("voice warm live probe skipped, VOICE_WARM_LIVE_PROVIDERS is empty");
        return;
    }
    for provider_id in &config.providers {
        let Some(model) = model_of(provider_id) else {
            println!(
                "skip {provider_id}: set VOICE_WARM_LIVE_MODEL_{}",
                provider_id.to_uppercase().replace('-', "_")
            );
            continue;
        };
        let run = ProviderRun {
            provider_id,
            model: &model,
            rounds: config.rounds,
        };
        let mut timings = Timings::default();
        if let Err(reason) = probe_warm(&run, &mut timings) {
            println!("warm {provider_id} failed: {}", short(&reason));
        }
        if let Err(reason) = probe_oneshot(&run, &mut timings) {
            println!("oneshot {provider_id} failed: {}", short(&reason));
        }
        println!("{}", summary_of(provider_id, &timings));
    }
}

#[test]
fn the_probe_is_skipped_without_the_live_flag() {
    if std::env::var("VOICE_WARM_LIVE").as_deref() == Ok("1") {
        return;
    }
    assert!(config_of_env().is_none());
}

#[test]
fn p50_takes_the_middle_value() {
    assert_eq!(p50(&[]), None);
    assert_eq!(p50(&[30, 10, 20]), Some(20));
}

#[test]
fn answers_print_at_most_eighty_characters_on_one_line() {
    let long = format!("a\n{}", "b".repeat(200));
    let shown = short(&long);
    assert_eq!(shown.chars().count(), 80);
    assert!(!shown.contains('\n'));
}
