use std::time::Duration;

use serde::{Deserialize, Serialize};
use serde_json::Value;

use super::passkey_bytes::{
    asserted_auth_data, attestation_object, b64, client_data, created_auth_data, signed_bytes,
    spki, un_b64, Ceremony, CREDENTIAL_ID_BYTES, ES256, PUBLIC_POINT_BYTES,
};
use super::passkey_end::AskEnd;
use super::passkey_rp::{rp_id_of, PageFrame};
use super::passkey_store::{PasskeyStore, StoreError, StoredPasskey};
use super::registry::PasskeyAccount;

const MAX_USER_ID_BYTES: usize = 64;
const MAX_USER_NAME_CHARS: usize = 64;
const CROSS_PLATFORM: &str = "cross-platform";
const INTERNAL: &str = "internal";
const MIN_TIMEOUT_MS: f64 = 30_000.0;
const MAX_TIMEOUT_MS: f64 = 600_000.0;
const DEFAULT_TIMEOUT_MS: f64 = 300_000.0;

pub(crate) struct MadeKey {
    pub(crate) blob: Vec<u8>,
    pub(crate) public_point: [u8; PUBLIC_POINT_BYTES],
}

#[derive(Debug, PartialEq, Eq)]
pub(crate) enum KeyFailure {
    Cancelled,
    Failed(i64),
}

pub(crate) struct SignAsk<'a> {
    pub(crate) blob: &'a [u8],
    pub(crate) message: &'a [u8],
    pub(crate) reason: &'a str,
    pub(crate) end: &'a AskEnd,
}

pub(crate) trait Authenticator: Send + Sync {
    fn is_available(&self) -> bool;
    fn make_key(&self) -> Result<MadeKey, KeyFailure>;
    fn sign(&self, ask: SignAsk<'_>) -> Result<Vec<u8>, KeyFailure>;
}

pub(crate) trait AskHost {
    fn may_sign(&self) -> bool;
    fn may_answer(&self) -> bool;
    fn choose(&self, site: &str, accounts: &[PasskeyAccount]) -> Option<String>;
    fn waits_for_touch(&self, site: &str);
    fn missed(&self, notice: Notice);
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum PageError {
    NotAllowed,
    InvalidState,
    Security,
    NotSupported,
    Type,
}

impl PageError {
    pub(crate) fn name(self) -> &'static str {
        match self {
            PageError::NotAllowed => "NotAllowedError",
            PageError::InvalidState => "InvalidStateError",
            PageError::Security => "SecurityError",
            PageError::NotSupported => "NotSupportedError",
            PageError::Type => "TypeError",
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Created {
    pub(crate) credential_id: String,
    #[serde(rename = "clientDataJSON")]
    pub(crate) client_data_json: String,
    pub(crate) attestation_object: String,
    pub(crate) authenticator_data: String,
    pub(crate) public_key: String,
    pub(crate) has_cred_props: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Asserted {
    pub(crate) credential_id: String,
    #[serde(rename = "clientDataJSON")]
    pub(crate) client_data_json: String,
    pub(crate) authenticator_data: String,
    pub(crate) signature: String,
    pub(crate) user_handle: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) enum Answer {
    Created(Box<Created>),
    Asserted(Box<Asserted>),
    Refused(PageError),
}

impl Answer {
    pub(crate) fn json(&self) -> String {
        let value = match self {
            Answer::Created(created) => serde_json::json!({ "created": created }),
            Answer::Asserted(asserted) => serde_json::json!({ "asserted": asserted }),
            Answer::Refused(error) => serde_json::json!({ "error": error.name() }),
        };
        value.to_string()
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Notice {
    Blocked,
    Missing,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct Outcome {
    pub(crate) answer: Answer,
    pub(crate) notice: Option<Notice>,
    pub(crate) has_waited: bool,
    pub(crate) missed: Option<Notice>,
}

impl Outcome {
    pub(crate) fn refused(error: PageError, reason: &str) -> Self {
        log::info!("[browser] passkey_refused reason={reason}");
        Self {
            answer: Answer::Refused(error),
            notice: None,
            has_waited: false,
            missed: None,
        }
    }

    fn answered(answer: Answer) -> Self {
        Self {
            answer,
            notice: None,
            has_waited: false,
            missed: None,
        }
    }

    pub(crate) fn is_success(&self) -> bool {
        !matches!(self.answer, Answer::Refused(_))
    }

    pub(crate) fn after_a_wait(self) -> Self {
        Self {
            has_waited: true,
            ..self
        }
    }

    pub(crate) fn after_a_miss(self, notice: Notice) -> Self {
        Self {
            missed: Some(notice),
            ..self.after_a_wait()
        }
    }

    fn noticed(notice: Notice, reason: &str) -> Self {
        Self {
            notice: Some(notice),
            ..Self::refused(PageError::NotAllowed, reason)
        }
    }
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
struct CreateOptions {
    challenge: String,
    rp_id: Option<String>,
    user_id: String,
    user_name: String,
    algorithms: Vec<i64>,
    exclude: Vec<String>,
    attachment: Option<String>,
    wants_cred_props: bool,
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
struct Allowed {
    id: String,
    transports: Vec<String>,
}

impl Allowed {
    fn is_elsewhere_only(&self) -> bool {
        !self.transports.is_empty() && !self.transports.iter().any(|name| name == INTERNAL)
    }
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
struct GetOptions {
    challenge: String,
    rp_id: Option<String>,
    allow: Vec<Allowed>,
}

pub(crate) fn timeout_of(options: &Value) -> Duration {
    let asked = options
        .get("timeout")
        .and_then(Value::as_f64)
        .filter(|asked| asked.is_finite())
        .unwrap_or(DEFAULT_TIMEOUT_MS);
    Duration::from_millis(asked.clamp(MIN_TIMEOUT_MS, MAX_TIMEOUT_MS) as u64)
}

fn same_id(listed: &str, stored: &str) -> bool {
    un_b64(listed).is_some_and(|bytes| b64(&bytes) == stored)
}

fn store_refusal(error: StoreError) -> Outcome {
    Outcome::refused(PageError::NotAllowed, error.code())
}

fn key_refusal(failure: KeyFailure) -> Outcome {
    let refusal = match failure {
        KeyFailure::Cancelled => Outcome::refused(PageError::NotAllowed, "cancelled"),
        KeyFailure::Failed(code) => {
            log::warn!("[browser] passkey_key_failed code={code}");
            Outcome::refused(PageError::NotAllowed, "key-failed")
        }
    };
    refusal.after_a_wait()
}

fn challenge_of(text: &str) -> Result<Vec<u8>, Outcome> {
    un_b64(text)
        .filter(|bytes| !bytes.is_empty())
        .ok_or_else(|| Outcome::refused(PageError::Type, "challenge"))
}

fn new_credential_id() -> [u8; CREDENTIAL_ID_BYTES] {
    use rand::Rng;
    let mut id = [0u8; CREDENTIAL_ID_BYTES];
    rand::rng().fill_bytes(&mut id);
    id
}

fn account_of(passkey: &StoredPasskey) -> PasskeyAccount {
    PasskeyAccount {
        credential_id: passkey.credential_id.clone(),
        name: passkey.user_name.clone(),
        created_ms: passkey.created_ms,
    }
}

fn is_hidden(mark: char) -> bool {
    mark.is_control() || matches!(mark, '\u{202a}'..='\u{202e}' | '\u{2066}'..='\u{2069}')
}

fn shown_name(sent: &str) -> String {
    let seen: String = sent.chars().filter(|mark| !is_hidden(*mark)).collect();
    seen.trim().chars().take(MAX_USER_NAME_CHARS).collect()
}

pub(crate) struct PasskeyCeremony<'a> {
    pub(crate) store: &'a PasskeyStore,
    pub(crate) authenticator: &'a dyn Authenticator,
    pub(crate) end: &'a AskEnd,
    pub(crate) host: &'a dyn AskHost,
    pub(crate) is_public_suffix: &'a dyn Fn(&str) -> bool,
    pub(crate) allows_loopback: bool,
    pub(crate) now_ms: i64,
}

impl PasskeyCeremony<'_> {
    fn site_of(&self, frame: &PageFrame, asked: Option<&str>) -> Result<String, Outcome> {
        if !frame.is_main {
            return Err(Outcome::noticed(Notice::Blocked, "frame"));
        }
        if !frame.is_secure(self.allows_loopback) {
            return Err(Outcome::refused(PageError::Security, "insecure"));
        }
        if !self.authenticator.is_available() {
            return Err(Outcome::noticed(Notice::Blocked, "no-authenticator"));
        }
        rp_id_of(frame, asked, self.is_public_suffix)
            .ok_or_else(|| Outcome::refused(PageError::Security, "rp-id"))
    }

    fn touch(&self, key: &str, message: &[u8], reason: &str) -> Result<Vec<u8>, Outcome> {
        if !self.host.may_sign() {
            return Err(Outcome::refused(PageError::NotAllowed, "surface"));
        }
        let blob = un_b64(key).ok_or_else(|| Outcome::refused(PageError::NotAllowed, "blob"))?;
        let signature = self
            .authenticator
            .sign(SignAsk {
                blob: &blob,
                message,
                reason,
                end: self.end,
            })
            .map_err(key_refusal)?;
        if !self.host.may_answer() {
            return Err(Outcome::refused(PageError::NotAllowed, "surface-after").after_a_wait());
        }
        Ok(signature)
    }

    pub(crate) fn create(&self, frame: &PageFrame, options: &Value) -> Outcome {
        self.created(frame, options)
            .map(|created| Outcome::answered(Answer::Created(Box::new(created))))
            .unwrap_or_else(|refusal| refusal)
    }

    fn created(&self, frame: &PageFrame, options: &Value) -> Result<Created, Outcome> {
        let options: CreateOptions = serde_json::from_value(options.clone())
            .map_err(|_| Outcome::refused(PageError::Type, "options"))?;
        let challenge = challenge_of(&options.challenge)?;
        let user_id = un_b64(&options.user_id)
            .filter(|id| (1..=MAX_USER_ID_BYTES).contains(&id.len()))
            .ok_or_else(|| Outcome::refused(PageError::Type, "user-id"))?;
        let site = self.site_of(frame, options.rp_id.as_deref())?;
        if options.attachment.as_deref() == Some(CROSS_PLATFORM) {
            return Err(Outcome::noticed(Notice::Blocked, "cross-platform"));
        }
        if !options.algorithms.is_empty() && !options.algorithms.contains(&ES256) {
            return Err(Outcome::refused(PageError::NotSupported, "algorithm"));
        }
        let client = client_data(Ceremony::Create, &challenge, &frame.origin());
        let reason = format!("create a passkey for {site}");
        let known = self.store.of_site(&site).map_err(store_refusal)?;
        let excluded = known.iter().find(|passkey| {
            options
                .exclude
                .iter()
                .any(|listed| same_id(listed, &passkey.credential_id))
        });
        if let Some(excluded) = excluded {
            let proof = signed_bytes(&asserted_auth_data(&site), &client);
            self.touch(&excluded.key, &proof, &reason)?;
            return Err(Outcome::refused(PageError::InvalidState, "excluded").after_a_wait());
        }
        if !self.host.may_sign() {
            return Err(Outcome::refused(PageError::NotAllowed, "surface"));
        }
        let made = self.authenticator.make_key().map_err(key_refusal)?;
        let credential_id = new_credential_id();
        let auth_data = created_auth_data(&site, &credential_id, &made.public_point);
        let key = b64(&made.blob);
        let signature = self.touch(&key, &signed_bytes(&auth_data, &client), &reason)?;
        self.store
            .add(StoredPasskey {
                credential_id: b64(&credential_id),
                rp_id: site,
                user_handle: b64(&user_id),
                user_name: shown_name(&options.user_name),
                created_ms: self.now_ms,
                key,
            })
            .map_err(store_refusal)?;
        Ok(Created {
            credential_id: b64(&credential_id),
            client_data_json: b64(&client),
            attestation_object: b64(&attestation_object(&auth_data, &signature)),
            authenticator_data: b64(&auth_data),
            public_key: b64(&spki(&made.public_point)),
            has_cred_props: options.wants_cred_props,
        })
    }

    pub(crate) fn get(&self, frame: &PageFrame, options: &Value) -> Outcome {
        self.asserted(frame, options)
            .map(|asserted| Outcome::answered(Answer::Asserted(Box::new(asserted))))
            .unwrap_or_else(|refusal| refusal)
    }

    fn picked(&self, site: &str, mut candidates: Vec<StoredPasskey>) -> Option<StoredPasskey> {
        if candidates.len() == 1 {
            return candidates.pop();
        }
        let accounts: Vec<PasskeyAccount> = candidates.iter().map(account_of).collect();
        let chosen = self.host.choose(site, &accounts)?;
        candidates
            .into_iter()
            .find(|passkey| passkey.credential_id == chosen)
    }

    fn asserted(&self, frame: &PageFrame, options: &Value) -> Result<Asserted, Outcome> {
        let options: GetOptions = serde_json::from_value(options.clone())
            .map_err(|_| Outcome::refused(PageError::Type, "options"))?;
        let challenge = challenge_of(&options.challenge)?;
        let site = self.site_of(frame, options.rp_id.as_deref())?;
        let mut candidates = self.store.of_site(&site).map_err(store_refusal)?;
        if !options.allow.is_empty() {
            candidates.retain(|passkey| {
                options
                    .allow
                    .iter()
                    .any(|allowed| same_id(&allowed.id, &passkey.credential_id))
            });
        }
        if candidates.is_empty() {
            let is_elsewhere_only =
                !options.allow.is_empty() && options.allow.iter().all(Allowed::is_elsewhere_only);
            let notice = match is_elsewhere_only {
                true => Notice::Blocked,
                false => Notice::Missing,
            };
            self.host.missed(notice);
            return Err(Outcome::refused(PageError::NotAllowed, "no-passkey").after_a_miss(notice));
        }
        let passkey = self
            .picked(&site, candidates)
            .ok_or_else(|| Outcome::refused(PageError::NotAllowed, "no-choice").after_a_wait())?;
        let client = client_data(Ceremony::Get, &challenge, &frame.origin());
        let auth_data = asserted_auth_data(&site);
        let reason = format!("sign in to {site}");
        self.host.waits_for_touch(&site);
        let signature = self.touch(&passkey.key, &signed_bytes(&auth_data, &client), &reason)?;
        Ok(Asserted {
            credential_id: passkey.credential_id,
            client_data_json: b64(&client),
            authenticator_data: b64(&auth_data),
            signature: b64(&signature),
            user_handle: passkey.user_handle,
        })
    }
}

#[cfg(test)]
pub(crate) mod test_support {
    use std::sync::Mutex;

    use ring::rand::SystemRandom;
    use ring::signature::{EcdsaKeyPair, KeyPair, ECDSA_P256_SHA256_ASN1_SIGNING};

    use super::*;
    use crate::util::lock_or_recover;

    #[derive(Clone, Copy, PartialEq, Eq)]
    pub(crate) enum Touch {
        Given,
        Cancelled,
        Failed,
        HeldUntilTheEnd,
    }

    pub(crate) struct SoftAuthenticator {
        pub(crate) is_available: bool,
        pub(crate) touch: Mutex<Touch>,
        pub(crate) reasons: Mutex<Vec<String>>,
    }

    impl SoftAuthenticator {
        pub(crate) fn with(touch: Touch) -> Self {
            Self {
                is_available: true,
                touch: Mutex::new(touch),
                reasons: Mutex::new(Vec::new()),
            }
        }

        pub(crate) fn reasons(&self) -> Vec<String> {
            lock_or_recover(&self.reasons).clone()
        }
    }

    impl Authenticator for SoftAuthenticator {
        fn is_available(&self) -> bool {
            self.is_available
        }

        fn make_key(&self) -> Result<MadeKey, KeyFailure> {
            let random = SystemRandom::new();
            let blob = EcdsaKeyPair::generate_pkcs8(&ECDSA_P256_SHA256_ASN1_SIGNING, &random)
                .map_err(|_| KeyFailure::Failed(1))?;
            let pair =
                EcdsaKeyPair::from_pkcs8(&ECDSA_P256_SHA256_ASN1_SIGNING, blob.as_ref(), &random)
                    .map_err(|_| KeyFailure::Failed(2))?;
            let public_point = pair
                .public_key()
                .as_ref()
                .try_into()
                .map_err(|_| KeyFailure::Failed(3))?;
            Ok(MadeKey {
                blob: blob.as_ref().to_vec(),
                public_point,
            })
        }

        fn sign(&self, ask: SignAsk<'_>) -> Result<Vec<u8>, KeyFailure> {
            lock_or_recover(&self.reasons).push(ask.reason.to_string());
            let touch = *lock_or_recover(&self.touch);
            if touch == Touch::Cancelled {
                return Err(KeyFailure::Cancelled);
            }
            if touch == Touch::Failed {
                return Err(KeyFailure::Failed(6));
            }
            if touch == Touch::HeldUntilTheEnd {
                ask.end.wait_end(Duration::from_secs(30));
                return Err(KeyFailure::Cancelled);
            }
            let random = SystemRandom::new();
            let pair = EcdsaKeyPair::from_pkcs8(&ECDSA_P256_SHA256_ASN1_SIGNING, ask.blob, &random)
                .map_err(|_| KeyFailure::Failed(4))?;
            pair.sign(&random, ask.message)
                .map(|signature| signature.as_ref().to_vec())
                .map_err(|_| KeyFailure::Failed(5))
        }
    }

    pub(crate) struct OpenHost {
        pub(crate) can_sign: bool,
        pub(crate) can_answer: bool,
        pub(crate) choice: Option<String>,
        pub(crate) offered: Mutex<Vec<PasskeyAccount>>,
        pub(crate) missed: Mutex<Vec<Notice>>,
        pub(crate) touched: Mutex<Vec<String>>,
    }

    impl Default for OpenHost {
        fn default() -> Self {
            Self {
                can_sign: true,
                can_answer: true,
                choice: None,
                offered: Mutex::new(Vec::new()),
                missed: Mutex::new(Vec::new()),
                touched: Mutex::new(Vec::new()),
            }
        }
    }

    impl AskHost for OpenHost {
        fn may_sign(&self) -> bool {
            self.can_sign
        }

        fn may_answer(&self) -> bool {
            self.can_answer
        }

        fn choose(&self, _site: &str, accounts: &[PasskeyAccount]) -> Option<String> {
            *lock_or_recover(&self.offered) = accounts.to_vec();
            self.choice.clone()
        }

        fn waits_for_touch(&self, site: &str) {
            lock_or_recover(&self.touched).push(site.to_string());
        }

        fn missed(&self, notice: Notice) {
            lock_or_recover(&self.missed).push(notice);
        }
    }

    pub(crate) fn listed(name: &str) -> bool {
        ["test", "co.test", "com"].contains(&name)
    }

    pub(crate) fn page(host: &str) -> PageFrame {
        PageFrame {
            is_main: true,
            scheme: "https".to_string(),
            host: host.to_string(),
            port: 0,
        }
    }

    pub(crate) fn create_options(user: &str) -> Value {
        serde_json::json!({
            "challenge": b64(b"a challenge of the site"),
            "rpId": "harborline.test",
            "userId": b64(user.as_bytes()),
            "userName": format!("{user}@harborline.test"),
            "algorithms": [-7, -257],
            "exclude": [],
            "attachment": null,
            "wantsCredProps": true,
        })
    }

    pub(crate) fn get_options() -> Value {
        serde_json::json!({
            "challenge": b64(b"another challenge"),
            "rpId": "harborline.test",
            "allow": [],
        })
    }
}

#[cfg(test)]
mod tests {
    use ring::signature::{UnparsedPublicKey, ECDSA_P256_SHA256_ASN1};
    use sha2::{Digest, Sha256};

    use super::super::passkey_bytes::AAGUID;
    use super::super::passkey_store::test_support::scratch_store;
    use super::test_support::*;
    use super::*;

    struct Bench {
        store: PasskeyStore,
        authenticator: SoftAuthenticator,
        end: AskEnd,
        host: OpenHost,
    }

    impl Bench {
        fn new() -> Self {
            Self {
                store: scratch_store(),
                authenticator: SoftAuthenticator::with(Touch::Given),
                end: AskEnd::default(),
                host: OpenHost::default(),
            }
        }

        fn ceremony(&self) -> PasskeyCeremony<'_> {
            PasskeyCeremony {
                store: &self.store,
                authenticator: &self.authenticator,
                end: &self.end,
                host: &self.host,
                is_public_suffix: &listed,
                allows_loopback: false,
                now_ms: 1_800_000_000_000,
            }
        }

        fn create(&self, options: &Value) -> Outcome {
            self.ceremony()
                .create(&page("login.harborline.test"), options)
        }

        fn get(&self, options: &Value) -> Outcome {
            self.ceremony().get(&page("login.harborline.test"), options)
        }

        fn created(&self, user: &str) -> Created {
            match self.create(&create_options(user)).answer {
                Answer::Created(created) => *created,
                other => panic!("no credential: {other:?}"),
            }
        }

        fn ids(&self) -> Vec<String> {
            self.store
                .list()
                .unwrap()
                .into_iter()
                .map(|passkey| passkey.credential_id)
                .collect()
        }
    }

    fn refusal(outcome: &Outcome) -> (PageError, Option<Notice>) {
        match outcome.answer {
            Answer::Refused(error) => (error, outcome.notice),
            _ => panic!("answered: {outcome:?}"),
        }
    }

    struct Reader<'a> {
        bytes: &'a [u8],
    }

    impl<'a> Reader<'a> {
        fn take(&mut self, count: usize) -> &'a [u8] {
            let (head, rest) = self.bytes.split_at(count);
            self.bytes = rest;
            head
        }

        fn head(&mut self, major: u8) -> usize {
            let lead = self.take(1)[0];
            assert_eq!(lead >> 5, major, "cbor major type");
            match lead & 0x1f {
                small @ 0..=23 => small as usize,
                24 => self.take(1)[0] as usize,
                25 => u16::from_be_bytes(self.take(2).try_into().unwrap()) as usize,
                other => panic!("cbor length {other}"),
            }
        }

        fn text(&mut self) -> &'a str {
            let length = self.head(3);
            std::str::from_utf8(self.take(length)).unwrap()
        }

        fn byte_string(&mut self) -> &'a [u8] {
            let length = self.head(2);
            self.take(length)
        }
    }

    struct Attested<'a> {
        auth_data: &'a [u8],
        signature: &'a [u8],
    }

    fn read_attestation(object: &[u8]) -> Attested<'_> {
        let mut reader = Reader { bytes: object };
        assert_eq!(reader.head(5), 3);
        assert_eq!(reader.text(), "fmt");
        assert_eq!(reader.text(), "packed");
        assert_eq!(reader.text(), "attStmt");
        assert_eq!(reader.head(5), 2);
        assert_eq!(reader.text(), "alg");
        assert_eq!(reader.take(1), [0x26]);
        assert_eq!(reader.text(), "sig");
        let signature = reader.byte_string();
        assert_eq!(reader.text(), "authData");
        let auth_data = reader.byte_string();
        assert!(reader.bytes.is_empty(), "nothing follows the attestation");
        Attested {
            auth_data,
            signature,
        }
    }

    struct Registered {
        credential_id: Vec<u8>,
        public_point: Vec<u8>,
    }

    fn read_created_auth_data(auth_data: &[u8], rp_id: &str) -> Registered {
        let mut reader = Reader { bytes: auth_data };
        assert_eq!(reader.take(32), Sha256::digest(rp_id.as_bytes()).as_slice());
        assert_eq!(reader.take(1), [0x45]);
        assert_eq!(reader.take(4), [0, 0, 0, 0]);
        assert_eq!(reader.take(16), AAGUID);
        let id_length = u16::from_be_bytes(reader.take(2).try_into().unwrap()) as usize;
        let credential_id = reader.take(id_length).to_vec();
        assert_eq!(reader.head(5), 5);
        assert_eq!(reader.take(2), [0x01, 0x02]);
        assert_eq!(reader.take(2), [0x03, 0x26]);
        assert_eq!(reader.take(2), [0x20, 0x01]);
        assert_eq!(reader.take(1), [0x21]);
        let x = reader.byte_string();
        assert_eq!(reader.take(1), [0x22]);
        let y = reader.byte_string();
        assert!(reader.bytes.is_empty(), "nothing follows the key");
        assert_eq!((x.len(), y.len()), (32, 32));
        let mut public_point = vec![0x04];
        public_point.extend_from_slice(x);
        public_point.extend_from_slice(y);
        Registered {
            credential_id,
            public_point,
        }
    }

    fn verify(public_point: &[u8], auth_data: &[u8], client: &[u8], signature: &[u8]) -> bool {
        let mut message = auth_data.to_vec();
        message.extend_from_slice(&Sha256::digest(client));
        UnparsedPublicKey::new(&ECDSA_P256_SHA256_ASN1, public_point)
            .verify(&message, signature)
            .is_ok()
    }

    fn read_client_data(client: &[u8], expected_type: &str, challenge: &[u8]) {
        let parsed: Value = serde_json::from_slice(client).unwrap();
        assert_eq!(parsed["type"], expected_type);
        assert_eq!(parsed["challenge"], b64(challenge));
        assert_eq!(parsed["origin"], "https://login.harborline.test");
        assert_eq!(parsed["crossOrigin"], false);
    }

    fn register(bench: &Bench, user: &str) -> Registered {
        let created = bench.created(user);
        let client = un_b64(&created.client_data_json).unwrap();
        read_client_data(&client, "webauthn.create", b"a challenge of the site");
        let object = un_b64(&created.attestation_object).unwrap();
        let attested = read_attestation(&object);
        assert_eq!(b64(attested.auth_data), created.authenticator_data);
        let registered = read_created_auth_data(attested.auth_data, "harborline.test");
        assert_eq!(b64(&registered.credential_id), created.credential_id);
        assert_eq!(registered.credential_id.len(), 32);
        assert!(verify(
            &registered.public_point,
            attested.auth_data,
            &client,
            attested.signature
        ));
        let der = un_b64(&created.public_key).unwrap();
        assert_eq!(&der[26..], registered.public_point.as_slice());
        registered
    }

    #[test]
    fn a_created_passkey_passes_a_verifier_written_from_the_spec() {
        let bench = Bench::new();
        let registered = register(&bench, "dana");
        assert_eq!(bench.ids(), [b64(&registered.credential_id)]);
        assert_eq!(
            bench.authenticator.reasons(),
            ["create a passkey for harborline.test"]
        );
        let stored = &bench.store.list().unwrap()[0];
        assert_eq!(stored.rp_id, "harborline.test");
        assert_eq!(stored.user_name, "dana@harborline.test");
        assert_eq!(stored.user_handle, b64(b"dana"));
        assert_eq!(stored.created_ms, 1_800_000_000_000);
    }

    #[test]
    fn an_account_name_is_cut_and_cleaned_before_it_is_stored() {
        let bench = Bench::new();
        let mut options = create_options("dana");
        options["userName"] = Value::from(format!(
            " da\u{0}na\n\u{202e}\u{1b}[31m {}",
            "x".repeat(70_000)
        ));
        assert!(matches!(bench.create(&options).answer, Answer::Created(_)));
        let stored = bench.store.list().unwrap()[0].user_name.clone();
        assert_eq!(stored.chars().count(), 64);
        assert!(stored.starts_with("dana[31m x"));
        let mut options = create_options("mara");
        options["userName"] = Value::from(" \u{7}\t ");
        assert!(matches!(bench.create(&options).answer, Answer::Created(_)));
        assert_eq!(bench.store.list().unwrap()[1].user_name, "");
    }

    #[test]
    fn a_sign_in_passes_the_verifier_with_the_registered_key() {
        let bench = Bench::new();
        let registered = register(&bench, "dana");
        let Answer::Asserted(asserted) = bench.get(&get_options()).answer else {
            panic!("no assertion");
        };
        let client = un_b64(&asserted.client_data_json).unwrap();
        read_client_data(&client, "webauthn.get", b"another challenge");
        let auth_data = un_b64(&asserted.authenticator_data).unwrap();
        assert_eq!(auth_data.len(), 37);
        assert_eq!(
            &auth_data[..32],
            Sha256::digest(b"harborline.test").as_slice()
        );
        assert_eq!(auth_data[32], 0x05);
        assert_eq!(&auth_data[33..], [0, 0, 0, 0]);
        assert_eq!(*lock(&bench.host.touched), ["harborline.test"]);
        assert_eq!(asserted.credential_id, b64(&registered.credential_id));
        assert_eq!(asserted.user_handle, b64(b"dana"));
        let signature = un_b64(&asserted.signature).unwrap();
        assert!(verify(
            &registered.public_point,
            &auth_data,
            &client,
            &signature
        ));
        let mut forged = client.clone();
        forged[10] ^= 1;
        assert!(!verify(
            &registered.public_point,
            &auth_data,
            &forged,
            &signature
        ));
        assert_eq!(
            bench.authenticator.reasons().last().map(String::as_str),
            Some("sign in to harborline.test")
        );
    }

    #[test]
    fn the_origin_in_client_data_is_the_frame_never_the_message() {
        let bench = Bench::new();
        let mut options = create_options("dana");
        options["origin"] = Value::from("https://northwind.test");
        options["rpId"] = Value::Null;
        let Answer::Created(created) = bench.create(&options).answer else {
            panic!("no credential");
        };
        let client: Value =
            serde_json::from_slice(&un_b64(&created.client_data_json).unwrap()).unwrap();
        assert_eq!(client["origin"], "https://login.harborline.test");
        assert_eq!(
            bench.store.list().unwrap()[0].rp_id,
            "login.harborline.test"
        );
    }

    #[test]
    fn refuses_a_frame_that_is_not_the_page() {
        let bench = Bench::new();
        let mut frame = page("login.harborline.test");
        frame.is_main = false;
        let created = bench.ceremony().create(&frame, &create_options("dana"));
        assert_eq!(
            refusal(&created),
            (PageError::NotAllowed, Some(Notice::Blocked))
        );
        let asserted = bench.ceremony().get(&frame, &get_options());
        assert_eq!(
            refusal(&asserted),
            (PageError::NotAllowed, Some(Notice::Blocked))
        );
        assert!(bench.authenticator.reasons().is_empty());
        assert!(bench.ids().is_empty());
    }

    #[test]
    fn refuses_an_origin_that_is_not_https() {
        let bench = Bench::new();
        let mut frame = page("login.harborline.test");
        frame.scheme = "http".to_string();
        let outcome = bench.ceremony().create(&frame, &create_options("dana"));
        assert_eq!(refusal(&outcome), (PageError::Security, None));
        let mut local = page("localhost");
        local.scheme = "http".to_string();
        local.port = 4173;
        let mut options = create_options("dana");
        options["rpId"] = Value::Null;
        let outcome = bench.ceremony().create(&local, &options);
        assert_eq!(refusal(&outcome), (PageError::Security, None));
        let debug = PasskeyCeremony {
            allows_loopback: true,
            ..bench.ceremony()
        };
        assert!(matches!(
            debug.create(&local, &options).answer,
            Answer::Created(_)
        ));
    }

    #[test]
    fn refuses_an_rp_id_wider_than_the_site() {
        let bench = Bench::new();
        for asked in ["test", "northwind.test", "line.test", "harborline.test/x"] {
            let mut options = create_options("dana");
            options["rpId"] = Value::from(asked);
            assert_eq!(
                refusal(&bench.create(&options)),
                (PageError::Security, None),
                "{asked}"
            );
            let mut options = get_options();
            options["rpId"] = Value::from(asked);
            assert_eq!(
                refusal(&bench.get(&options)),
                (PageError::Security, None),
                "{asked}"
            );
        }
        assert!(bench.authenticator.reasons().is_empty());
    }

    #[test]
    fn takes_only_es256() {
        let bench = Bench::new();
        let mut options = create_options("dana");
        options["algorithms"] = serde_json::json!([-257, -8]);
        assert_eq!(
            refusal(&bench.create(&options)),
            (PageError::NotSupported, None)
        );
        options["algorithms"] = serde_json::json!([]);
        assert!(matches!(bench.create(&options).answer, Answer::Created(_)));
    }

    #[test]
    fn odd_options_are_a_type_error_and_never_a_panic() {
        let bench = Bench::new();
        for options in [
            Value::Null,
            serde_json::json!("text"),
            serde_json::json!([]),
            serde_json::json!({}),
            serde_json::json!({ "challenge": 7 }),
            serde_json::json!({ "challenge": "" }),
            serde_json::json!({ "challenge": "!!!" }),
            serde_json::json!({ "challenge": "YQ", "userId": "" }),
            serde_json::json!({ "challenge": "YQ", "userId": b64(&[1u8; 65]) }),
            serde_json::json!({ "challenge": "YQ", "userId": "YQ", "exclude": "all" }),
        ] {
            assert_eq!(
                refusal(&bench.create(&options)),
                (PageError::Type, None),
                "{options}"
            );
        }
        for options in [
            Value::Null,
            serde_json::json!({}),
            serde_json::json!({ "challenge": "YQ", "allow": [7] }),
        ] {
            assert_eq!(
                refusal(&bench.get(&options)),
                (PageError::Type, None),
                "{options}"
            );
        }
    }

    #[test]
    fn a_request_for_a_security_key_or_a_phone_gets_the_notice() {
        let bench = Bench::new();
        let mut options = create_options("dana");
        options["attachment"] = Value::from("cross-platform");
        assert_eq!(
            refusal(&bench.create(&options)),
            (PageError::NotAllowed, Some(Notice::Blocked))
        );
        let mut options = get_options();
        options["allow"] = serde_json::json!([
            { "id": "YQ", "transports": ["usb", "nfc"] },
            { "id": "Yg", "transports": ["hybrid"] },
        ]);
        assert_eq!(refusal(&bench.get(&options)), (PageError::NotAllowed, None));
        assert_eq!(*lock(&bench.host.missed), [Notice::Blocked]);
        assert!(bench.authenticator.reasons().is_empty());
    }

    #[test]
    fn a_passkey_goodboy_does_not_have_tells_the_host_and_no_touch_is_asked() {
        let bench = Bench::new();
        let missed = |options: &Value| {
            let before = lock(&bench.host.missed).len();
            let outcome = bench.get(options);
            assert_eq!(refusal(&outcome), (PageError::NotAllowed, None));
            assert!(outcome.has_waited);
            lock(&bench.host.missed)[before..].to_vec()
        };
        assert_eq!(missed(&get_options()), [Notice::Missing]);
        bench.created("dana");
        let touches = bench.authenticator.reasons().len();
        let mut options = get_options();
        options["allow"] = serde_json::json!([{ "id": "YQ", "transports": [] }]);
        assert_eq!(missed(&options), [Notice::Missing]);
        options["allow"] = serde_json::json!([
            { "id": "YQ", "transports": ["usb"] },
            { "id": "Yg", "transports": ["internal"] },
        ]);
        assert_eq!(missed(&options), [Notice::Missing]);
        options["rpId"] = Value::from("login.harborline.test");
        options["allow"] = serde_json::json!([]);
        assert_eq!(missed(&options), [Notice::Missing]);
        assert_eq!(bench.authenticator.reasons().len(), touches);
    }

    #[test]
    fn every_refusal_after_a_wait_says_it_waited_and_no_other_does() {
        let mut bench = Bench::new();
        let made = bench.create(&create_options("dana"));
        assert!(made.is_success());
        assert!(!made.has_waited);
        let dana = bench.ids()[0].clone();
        let mut excluding = create_options("nora");
        excluding["exclude"] = serde_json::json!([dana]);
        assert!(bench.create(&excluding).has_waited);
        bench.created("mara");
        assert!(bench.get(&get_options()).has_waited);
        bench.host.choice = Some(dana);
        assert!(!bench.get(&get_options()).has_waited);
        *lock(&bench.authenticator.touch) = Touch::Cancelled;
        let cancelled = bench.get(&get_options());
        assert!(cancelled.has_waited);
        assert!(!cancelled.is_success());
        assert!(bench.create(&create_options("nora")).has_waited);
        *lock(&bench.authenticator.touch) = Touch::Failed;
        assert!(bench.get(&get_options()).has_waited);
        *lock(&bench.authenticator.touch) = Touch::Given;
        bench.host.can_answer = false;
        assert!(bench.get(&get_options()).has_waited);
        bench.host.can_sign = false;
        assert!(!bench.get(&get_options()).has_waited);
        assert!(!bench.get(&Value::Null).has_waited);
        let mut wide = get_options();
        wide["rpId"] = Value::from("test");
        assert!(!bench.get(&wide).has_waited);
    }

    #[test]
    fn an_allow_list_picks_the_passkey_it_names() {
        let bench = Bench::new();
        let dana = bench.created("dana");
        let mara = bench.created("mara");
        let mut options = get_options();
        options["allow"] = serde_json::json!([
            { "id": "YQ", "transports": ["usb"] },
            { "id": format!("{}==", mara.credential_id), "transports": ["internal"] },
        ]);
        let Answer::Asserted(asserted) = bench.get(&options).answer else {
            panic!("no assertion");
        };
        assert_eq!(asserted.credential_id, mara.credential_id);
        assert_ne!(asserted.credential_id, dana.credential_id);
        assert!(lock(&bench.host.offered).is_empty());
    }

    fn lock<T>(mutex: &std::sync::Mutex<T>) -> std::sync::MutexGuard<'_, T> {
        crate::util::lock_or_recover(mutex)
    }

    #[test]
    fn more_than_one_account_asks_which_and_signs_with_the_chosen_one() {
        let mut bench = Bench::new();
        let dana = bench.created("dana");
        let mara = bench.created("mara");
        bench.host.choice = Some(mara.credential_id.clone());
        let Answer::Asserted(asserted) = bench.get(&get_options()).answer else {
            panic!("no assertion");
        };
        assert_eq!(asserted.credential_id, mara.credential_id);
        assert_eq!(asserted.user_handle, b64(b"mara"));
        assert_eq!(
            *lock(&bench.host.offered),
            [
                PasskeyAccount {
                    credential_id: dana.credential_id,
                    name: "dana@harborline.test".to_string(),
                    created_ms: 1_800_000_000_000,
                },
                PasskeyAccount {
                    credential_id: mara.credential_id,
                    name: "mara@harborline.test".to_string(),
                    created_ms: 1_800_000_000_000,
                },
            ]
        );
    }

    #[test]
    fn no_choice_or_a_choice_that_was_not_offered_signs_nothing() {
        let mut bench = Bench::new();
        bench.created("dana");
        bench.created("mara");
        let signed = bench.authenticator.reasons().len();
        assert_eq!(
            refusal(&bench.get(&get_options())),
            (PageError::NotAllowed, None)
        );
        bench.host.choice = Some("not-offered".to_string());
        assert_eq!(
            refusal(&bench.get(&get_options())),
            (PageError::NotAllowed, None)
        );
        assert_eq!(bench.authenticator.reasons().len(), signed);
    }

    #[test]
    fn a_cancelled_touch_is_the_normal_cancel_and_stores_nothing() {
        let bench = Bench::new();
        *lock(&bench.authenticator.touch) = Touch::Cancelled;
        assert_eq!(
            refusal(&bench.create(&create_options("dana"))),
            (PageError::NotAllowed, None)
        );
        assert!(bench.ids().is_empty());
        *lock(&bench.authenticator.touch) = Touch::Given;
        bench.created("dana");
        *lock(&bench.authenticator.touch) = Touch::Cancelled;
        assert_eq!(
            refusal(&bench.get(&get_options())),
            (PageError::NotAllowed, None)
        );
    }

    #[test]
    fn a_new_key_for_the_same_account_replaces_the_old_one_only_once_stored() {
        let bench = Bench::new();
        let first = bench.created("dana");
        *lock(&bench.authenticator.touch) = Touch::Cancelled;
        assert_eq!(
            refusal(&bench.create(&create_options("dana"))),
            (PageError::NotAllowed, None)
        );
        assert_eq!(bench.ids(), std::slice::from_ref(&first.credential_id));
        *lock(&bench.authenticator.touch) = Touch::Given;
        let second = bench.created("dana");
        assert_ne!(first.credential_id, second.credential_id);
        assert_eq!(bench.ids(), [second.credential_id]);
    }

    #[test]
    fn an_excluded_passkey_is_an_invalid_state_only_after_a_touch() {
        let bench = Bench::new();
        let first = bench.created("dana");
        let mut options = create_options("mara");
        options["exclude"] = serde_json::json!(["YQ", first.credential_id]);
        assert_eq!(
            refusal(&bench.create(&options)),
            (PageError::InvalidState, None)
        );
        assert_eq!(bench.authenticator.reasons().len(), 2);
        *lock(&bench.authenticator.touch) = Touch::Cancelled;
        assert_eq!(
            refusal(&bench.create(&options)),
            (PageError::NotAllowed, None)
        );
        assert_eq!(bench.ids(), [first.credential_id]);
    }

    #[test]
    fn an_excluded_id_of_another_site_excludes_nothing() {
        let bench = Bench::new();
        let first = bench.created("dana");
        let mut options = create_options("mara");
        options["rpId"] = Value::from("login.harborline.test");
        options["exclude"] = serde_json::json!([first.credential_id]);
        assert!(matches!(bench.create(&options).answer, Answer::Created(_)));
        assert_eq!(bench.ids().len(), 2);
    }

    #[test]
    fn signs_nothing_when_the_tab_may_not_be_answered() {
        let mut bench = Bench::new();
        bench.created("dana");
        bench.host.can_sign = false;
        let signed = bench.authenticator.reasons().len();
        assert_eq!(
            refusal(&bench.get(&get_options())),
            (PageError::NotAllowed, None)
        );
        assert_eq!(
            refusal(&bench.create(&create_options("mara"))),
            (PageError::NotAllowed, None)
        );
        assert_eq!(bench.authenticator.reasons().len(), signed);
        assert_eq!(bench.ids().len(), 1);
    }

    #[test]
    fn a_tab_that_left_during_the_touch_gets_no_answer_and_stores_no_key() {
        let mut bench = Bench::new();
        bench.created("dana");
        bench.host.can_answer = false;
        assert_eq!(
            refusal(&bench.get(&get_options())),
            (PageError::NotAllowed, None)
        );
        assert_eq!(
            refusal(&bench.create(&create_options("mara"))),
            (PageError::NotAllowed, None)
        );
        assert_eq!(bench.ids().len(), 1);
    }

    #[test]
    fn a_mac_that_cannot_verify_gets_the_old_notice() {
        let mut bench = Bench::new();
        bench.authenticator.is_available = false;
        assert_eq!(
            refusal(&bench.create(&create_options("dana"))),
            (PageError::NotAllowed, Some(Notice::Blocked))
        );
        assert_eq!(
            refusal(&bench.get(&get_options())),
            (PageError::NotAllowed, Some(Notice::Blocked))
        );
    }

    #[test]
    fn a_store_from_a_newer_app_refuses_without_a_touch() {
        let bench = Bench::new();
        bench.created("dana");
        let path = std::env::temp_dir().join(format!("goodboy-newer-{}", crate::util::uuid_v4()));
        std::fs::write(&path, br#"{"version":9,"passkeys":[]}"#).unwrap();
        let newer = PasskeyStore::at(path);
        let ceremony = PasskeyCeremony {
            store: &newer,
            ..bench.ceremony()
        };
        let signed = bench.authenticator.reasons().len();
        let frame = page("login.harborline.test");
        assert_eq!(
            refusal(&ceremony.get(&frame, &get_options())),
            (PageError::NotAllowed, None)
        );
        assert_eq!(
            refusal(&ceremony.create(&frame, &create_options("mara"))),
            (PageError::NotAllowed, None)
        );
        assert_eq!(bench.authenticator.reasons().len(), signed);
    }

    #[test]
    fn the_timeout_is_clamped_to_a_range_a_person_can_meet() {
        let of = |timeout: Value| timeout_of(&serde_json::json!({ "timeout": timeout }));
        assert_eq!(of(Value::Null), Duration::from_secs(300));
        assert_eq!(of(Value::from(1)), Duration::from_secs(30));
        assert_eq!(of(Value::from(60_000)), Duration::from_secs(60));
        assert_eq!(of(Value::from(1e12)), Duration::from_secs(600));
        assert_eq!(of(Value::from(-5)), Duration::from_secs(30));
        assert_eq!(of(Value::from("soon")), Duration::from_secs(300));
        assert_eq!(timeout_of(&Value::Null), Duration::from_secs(300));
    }

    #[test]
    fn the_answer_for_the_page_names_only_a_standard_error() {
        assert_eq!(
            Answer::Refused(PageError::NotAllowed).json(),
            r#"{"error":"NotAllowedError"}"#
        );
        let bench = Bench::new();
        let created = bench.create(&create_options("dana")).answer.json();
        let parsed: Value = serde_json::from_str(&created).unwrap();
        assert_eq!(parsed["created"]["hasCredProps"], true);
        assert!(parsed["created"]["clientDataJSON"].is_string());
        assert!(!created.contains("key\""));
    }
}
