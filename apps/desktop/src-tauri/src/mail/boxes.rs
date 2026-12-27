use tokio::io::{AsyncRead, AsyncWrite};

use super::error::MailError;
use super::imap::session::{Part, Session};
use super::imap::value::Value;

pub(crate) const SENT_NAMES: [&str; 33] = [
    "sent",
    "sent mail",
    "sent messages",
    "sent items",
    "posta inviata",
    "inviata",
    "inviati",
    "elementi inviati",
    "messaggi inviati",
    "gesendet",
    "gesendete elemente",
    "gesendete objekte",
    "gesendete nachrichten",
    "envoyés",
    "messages envoyés",
    "éléments envoyés",
    "courrier envoyé",
    "enviados",
    "mensajes enviados",
    "elementos enviados",
    "correo enviado",
    "e-mails enviados",
    "itens enviados",
    "mensagens enviadas",
    "verzonden",
    "verzonden items",
    "verzonden berichten",
    "skickat",
    "skickade objekt",
    "sendt",
    "sendte elementer",
    "sendt post",
    "wysłane",
];
const DRAFT_NAMES: [&str; 3] = ["drafts", "draft", "bozze"];

#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub(crate) struct Boxes {
    pub sent: Option<Vec<u8>>,
    pub drafts: Option<Vec<u8>>,
}

struct Listed {
    flags: Vec<String>,
    delimiter: Option<String>,
    name: Vec<u8>,
}

impl Listed {
    fn of(values: &[Value]) -> Option<Self> {
        let flags = values
            .get(2)?
            .list()?
            .iter()
            .filter_map(|flag| flag.atom().map(str::to_ascii_lowercase))
            .collect();
        let name = values.get(4)?.bytes()?.to_vec();
        if name.iter().any(|byte| matches!(byte, b'\r' | b'\n' | 0)) {
            return None;
        }
        Some(Self {
            flags,
            delimiter: values.get(3)?.string(),
            name,
        })
    }

    fn has_flag(&self, flag: &str) -> bool {
        self.flags.iter().any(|found| found == flag)
    }

    fn leaf(&self) -> String {
        let name = String::from_utf8_lossy(&self.name).to_lowercase();
        let Some(delimiter) = self.delimiter.as_deref().filter(|found| !found.is_empty()) else {
            return name;
        };
        name.rsplit(delimiter)
            .next()
            .unwrap_or_default()
            .to_string()
    }
}

fn pick(listed: &[Listed], flag: &str, names: &[&str]) -> Option<Vec<u8>> {
    let usable = || listed.iter().filter(|found| !found.has_flag("\\noselect"));
    usable()
        .find(|found| found.has_flag(flag))
        .or_else(|| {
            names
                .iter()
                .find_map(|name| usable().find(|found| found.leaf() == *name))
        })
        .map(|found| found.name.clone())
}

pub(crate) async fn find_boxes<S: AsyncRead + AsyncWrite + Unpin>(
    session: &mut Session<S>,
) -> Result<Boxes, MailError> {
    let reply = session.expect(&[Part::Text("LIST \"\" \"*\"")]).await?;
    let listed: Vec<Listed> = reply
        .tokens("LIST")
        .filter_map(|values| Listed::of(&values))
        .collect();
    Ok(Boxes {
        sent: pick(&listed, "\\sent", &SENT_NAMES),
        drafts: pick(&listed, "\\drafts", &DRAFT_NAMES),
    })
}
