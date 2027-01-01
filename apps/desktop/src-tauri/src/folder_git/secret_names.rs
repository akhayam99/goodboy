use crate::util::disk_name::as_the_disk_reads;

const SECRET_NAMES: &[&str] = &[
    "id_rsa",
    "id_rsa.pub",
    "id_dsa",
    "id_dsa.pub",
    "id_ecdsa",
    "id_ecdsa.pub",
    "id_ed25519",
    "id_ed25519.pub",
    ".npmrc",
    ".pypirc",
    ".netrc",
    ".pgpass",
    "credentials",
    "credentials.json",
];

const SECRET_EXTENSIONS: &[&str] = &["pem", "key", "p12", "pfx", "jks", "keystore"];

const LIKELY_SECRET_NAMES: &[&str] = &[
    ".git-credentials",
    "*.env",
    "*.ppk",
    "*.keychain*",
    "*.kdbx",
    "*.secret",
    "id_rsa*",
    "id_dsa*",
    "id_ecdsa*",
    "id_ed25519*",
    "credentials*",
    "secrets*",
    "client_secret*",
    "passwords*",
    "kubeconfig*",
    "service-account*",
    "service_account*",
    "*.p8",
    "*.tfvars*",
    "*.tfstate*",
];

const ENV_PREFIX: &str = ".env";
const ENV_PATTERNS: &[&str] = &["", "rc", ".*", "-*", "_*", "rc.*", "rc-*", "rc_*"];
const EXAMPLE_ENDINGS: &[&str] = &[".example", ".sample", ".template", ".dist"];

fn is_secret_reading(name: &str) -> bool {
    if name.starts_with(ENV_PREFIX) || SECRET_NAMES.contains(&name) {
        return true;
    }
    name.rsplit_once('.')
        .is_some_and(|(stem, extension)| !stem.is_empty() && SECRET_EXTENSIONS.contains(&extension))
}

fn is_like(name: &str, pattern: &str) -> bool {
    let Some((first, rest)) = pattern.split_once('*') else {
        return name == pattern;
    };
    let Some(after) = name.strip_prefix(first) else {
        return false;
    };
    match rest.split_once('*') {
        Some((middle, _)) => after.contains(middle),
        None => after.ends_with(rest),
    }
}

pub(crate) fn is_secret_name(name: &str) -> bool {
    is_secret_reading(&as_the_disk_reads(name))
}

pub(crate) fn is_likely_secret_name(name: &str) -> bool {
    let reading = as_the_disk_reads(name);
    LIKELY_SECRET_NAMES
        .iter()
        .any(|pattern| is_like(&reading, pattern))
}

pub(super) fn is_example_name(name: &str) -> bool {
    let reading = as_the_disk_reads(name);
    reading.starts_with(ENV_PREFIX)
        && EXAMPLE_ENDINGS
            .iter()
            .any(|ending| reading.ends_with(ending))
}

fn is_public_key_name(name: &str) -> bool {
    let reading = as_the_disk_reads(name);
    reading.starts_with("id_") && reading.ends_with(".pub")
}

pub(super) fn is_secret_to_commit(name: &str) -> bool {
    is_secret_name(name) && !is_example_name(name) && !is_public_key_name(name)
}

pub(super) fn is_likely_secret_to_commit(name: &str) -> bool {
    is_likely_secret_name(name) && !is_public_key_name(name)
}

fn is_covered_by_env_patterns(reading: &str) -> bool {
    reading
        .strip_prefix(ENV_PREFIX)
        .map(|rest| rest.strip_prefix("rc").unwrap_or(rest))
        .is_some_and(|rest| rest.is_empty() || rest.starts_with(['.', '-', '_']))
}

fn env_patterns(name: &str) -> Vec<String> {
    let written: String = name.chars().take(ENV_PREFIX.len()).collect();
    let own = match written == ENV_PREFIX {
        true => Vec::new(),
        false => vec![name.to_string(), format!("{written}.*")],
    };
    ENV_PATTERNS
        .iter()
        .map(|rest| format!("{ENV_PREFIX}{rest}"))
        .chain(own)
        .collect()
}

pub(super) fn secret_patterns(name: &str) -> Vec<String> {
    let reading = as_the_disk_reads(name);
    if is_covered_by_env_patterns(&reading) {
        return env_patterns(name);
    }
    if SECRET_NAMES.contains(&reading.as_str()) {
        return as_written_too(reading, name.to_string());
    }
    if reading.starts_with(ENV_PREFIX) {
        return Vec::new();
    }
    match (reading.rsplit_once('.'), name.rsplit_once('.')) {
        (Some((_, extension)), Some((_, written))) => {
            as_written_too(format!("*.{extension}"), format!("*.{written}"))
        }
        _ => as_written_too(reading, name.to_string()),
    }
}

pub(super) fn as_written_too(pattern: String, written: String) -> Vec<String> {
    if pattern == written {
        return vec![pattern];
    }
    vec![pattern, written]
}
