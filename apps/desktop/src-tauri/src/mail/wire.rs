use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

pub(crate) use super::mime::invite::MailInvite;
pub(crate) use super::mime::spans::TextSpan;

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum MailSource {
    #[default]
    Imap,
    Mac,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct MailAccount {
    pub id: String,
    pub address: String,
    pub host: String,
    pub port: u16,
    pub created_at: i64,
    pub source: MailSource,
    pub mac_id: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct MailMacAccount {
    pub mac_id: String,
    pub address: String,
    pub host: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum MailMacPane {
    Accounts,
    Automation,
}

#[derive(Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct MailConnectRequest {
    pub address: String,
    pub host: String,
    pub port: u16,
    pub password: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct MailAccountFailure {
    pub account_id: String,
    pub kind: String,
    pub message: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum MailBoxName {
    Inbox,
    Sent,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub(crate) struct MailFrom {
    pub name: String,
    pub address: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct MailAttachment {
    pub name: String,
    pub mime_type: String,
    pub size: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct MailMessage {
    pub id: String,
    pub account_id: String,
    #[serde(rename = "box")]
    pub mailbox: MailBoxName,
    pub uid: u32,
    pub from: MailFrom,
    pub to: Vec<String>,
    pub cc: Vec<String>,
    pub reply_to: Option<String>,
    pub subject: String,
    pub at: i64,
    pub text: String,
    pub spans: Option<Vec<TextSpan>>,
    pub is_text_cut: bool,
    pub has_formatted: bool,
    pub headers: BTreeMap<String, String>,
    pub refs: Vec<String>,
    pub invite: Option<MailInvite>,
    pub is_reported: bool,
    pub is_verified: bool,
    pub signed_by: Option<String>,
    pub link_hosts: Vec<String>,
    pub attachments: Vec<MailAttachment>,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct MailText {
    pub text: String,
    pub spans: Option<Vec<TextSpan>>,
    pub is_text_cut: bool,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct MailWhole {
    pub text: MailText,
    pub formatted: Option<MailText>,
    pub undrawn: Option<String>,
    pub link_hosts: Vec<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct MailListRequest {
    pub accounts: Vec<MailAccount>,
    pub since: i64,
    pub can_open_mail: bool,
    pub is_fresh: bool,
    pub is_pressed: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct MailList {
    pub items: Vec<MailMessage>,
    pub failed_accounts: Vec<MailAccountFailure>,
    pub sent_missing: Vec<String>,
    pub is_cut: bool,
    pub is_partial: bool,
    pub missed: usize,
    pub is_waking: bool,
    pub is_busy: bool,
    pub wait_ms: u64,
    pub listed_at: Option<i64>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct MailDraftRequest {
    pub account: MailAccount,
    pub to: String,
    pub subject: String,
    pub text: String,
    pub in_reply_to: Option<String>,
    pub in_reply_to_uid: Option<u32>,
    pub refs: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct MailChanged {
    pub account_id: String,
}

#[cfg(test)]
mod tests;
