use crate::folder_git::{is_likely_secret_name, is_secret_name};

pub(super) fn is_secret_file(name: &str) -> bool {
    let name = name.trim();
    is_secret_name(name) || is_likely_secret_name(name)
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
            ".git-credentials",
            "service-account.json",
            ".env copy",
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
