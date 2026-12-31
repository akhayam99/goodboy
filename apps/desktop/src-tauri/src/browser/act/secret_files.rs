use crate::folder_git::is_secret_name;

const MORE_SECRET_NAMES: [&str; 17] = [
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
    "*.p8",
    "*.tfvars*",
    "*.tfstate*",
];

fn is_like(name: &str, pattern: &str) -> bool {
    let parts: Vec<&str> = pattern.split('*').collect();
    let (Some(first), Some(last)) = (parts.first(), parts.last()) else {
        return false;
    };
    if parts.len() == 1 {
        return name == pattern;
    }
    let Some(rest) = name.strip_prefix(first) else {
        return false;
    };
    if !rest.ends_with(last) {
        return false;
    }
    let middle = &rest[..rest.len() - last.len()];
    parts[1..parts.len() - 1]
        .iter()
        .all(|part| middle.contains(part))
}

pub(super) fn is_secret_file(name: &str) -> bool {
    let name = name.trim().to_lowercase();
    is_secret_name(&name)
        || MORE_SECRET_NAMES
            .iter()
            .any(|pattern| is_like(&name, pattern))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn knows_a_secret_by_its_name_or_its_ending_in_any_case() {
        for name in [
            ".env",
            ".env.local",
            ".netrc",
            "prod.env",
            "server.pem",
            "Server.PEM",
            "tls.key",
            "cert.p12",
            "cert.pfx",
            "id_rsa",
            "id_rsa.pub",
            "id_ed25519",
            "credentials",
            "credentials.json",
            "Credentials.csv",
            "login.keychain",
            "login.keychain-db",
            "vault.kdbx",
            "secrets.yaml",
            "client_secret.json",
            "client_secret_42.apps.json",
            "passwords.csv",
            "kubeconfig",
            "kubeconfig.yaml",
            "AuthKey.p8",
            "prod.tfvars",
            "prod.auto.tfvars.json",
            "terraform.tfstate",
            "terraform.tfstate.backup",
        ] {
            assert!(is_secret_file(name), "{name}");
        }
    }

    #[test]
    fn leaves_a_plain_file_alone() {
        for name in [
            "report.pdf",
            "environment.md",
            "keyboard.png",
            "monkey.txt",
            "my-secrets-plan.md",
            "",
        ] {
            assert!(!is_secret_file(name), "{name}");
        }
    }
}
