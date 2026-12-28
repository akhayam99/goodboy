use serde::{Deserialize, Serialize};

use super::error::MailError;

const KEY_PREFIX: &str = "goodboy.mail.imap.";
const ID_LENGTH: usize = 32;

#[derive(Clone, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct Secret {
    pub address: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub user: Option<String>,
    pub host: String,
    pub port: u16,
    pub password: String,
}

impl Secret {
    pub(crate) fn user(&self) -> &str {
        self.user.as_deref().unwrap_or(&self.address)
    }
}

pub(crate) trait PasswordVault: Send + Sync {
    fn save(&self, key: &str, value: &str) -> Result<(), MailError>;
    fn read(&self, key: &str) -> Result<Option<String>, MailError>;
    fn forget(&self, key: &str) -> Result<(), MailError>;
}

pub(crate) fn new_account_id() -> String {
    format!("{:032x}", rand::random::<u128>())
}

pub(crate) fn key_of(id: &str) -> Result<String, MailError> {
    let is_id = id.len() == ID_LENGTH
        && id
            .bytes()
            .all(|byte| byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte));
    if !is_id {
        return Err(MailError::Refused(
            "the mail account id is not one Goodboy made".to_string(),
        ));
    }
    Ok(format!("{KEY_PREFIX}{id}"))
}

fn keychain_error() -> MailError {
    MailError::Keychain("the password store refused the mail password".to_string())
}

pub(crate) fn save_secret(
    vault: &dyn PasswordVault,
    id: &str,
    secret: &Secret,
) -> Result<(), MailError> {
    let value = serde_json::to_string(secret).map_err(|_| keychain_error())?;
    vault.save(&key_of(id)?, &value)
}

pub(crate) fn read_secret(vault: &dyn PasswordVault, id: &str) -> Result<Secret, MailError> {
    let value = vault.read(&key_of(id)?)?.ok_or_else(|| {
        MailError::Keychain(
            "the password for this mail account is missing from the password store".to_string(),
        )
    })?;
    serde_json::from_str(&value).map_err(|_| keychain_error())
}

pub(crate) struct Keychain;

impl PasswordVault for Keychain {
    fn save(&self, key: &str, value: &str) -> Result<(), MailError> {
        crate::secrets::set(key, value).map_err(|_| keychain_error())
    }

    fn read(&self, key: &str) -> Result<Option<String>, MailError> {
        crate::secrets::read(key).map_err(|_| keychain_error())
    }

    fn forget(&self, key: &str) -> Result<(), MailError> {
        crate::secrets::clear(key).map_err(|_| keychain_error())
    }
}

#[cfg(test)]
pub(crate) mod test_support {
    use std::collections::HashMap;
    use std::sync::Mutex;

    use super::*;

    #[derive(Default)]
    pub(crate) struct FakeVault {
        pub entries: Mutex<HashMap<String, String>>,
        pub is_locked: bool,
    }

    impl FakeVault {
        pub(crate) fn keys(&self) -> Vec<String> {
            let mut keys: Vec<String> = self.entries.lock().unwrap().keys().cloned().collect();
            keys.sort();
            keys
        }

        fn refuse_when_locked(&self) -> Result<(), MailError> {
            if self.is_locked {
                return Err(keychain_error());
            }
            Ok(())
        }
    }

    impl PasswordVault for FakeVault {
        fn save(&self, key: &str, value: &str) -> Result<(), MailError> {
            self.refuse_when_locked()?;
            self.entries
                .lock()
                .unwrap()
                .insert(key.to_string(), value.to_string());
            Ok(())
        }

        fn read(&self, key: &str) -> Result<Option<String>, MailError> {
            self.refuse_when_locked()?;
            Ok(self.entries.lock().unwrap().get(key).cloned())
        }

        fn forget(&self, key: &str) -> Result<(), MailError> {
            self.refuse_when_locked()?;
            self.entries.lock().unwrap().remove(key);
            Ok(())
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_new_id_names_its_own_entry_and_another_shape_is_refused() {
        let id = new_account_id();
        assert_eq!(key_of(&id).unwrap(), format!("goodboy.mail.imap.{id}"));
        assert_ne!(new_account_id(), id);
        for id in [
            "",
            "abc",
            "../../goodboy.credential.0123456789abcdef0123456789abcd",
            "0123456789ABCDEF0123456789ABCDEF",
            "0123456789abcdef0123456789abcdeg",
        ] {
            assert!(matches!(key_of(id), Err(MailError::Refused(_))), "{id}");
        }
    }
}
