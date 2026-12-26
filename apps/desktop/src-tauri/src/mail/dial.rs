use std::future::Future;
use std::pin::Pin;
use std::sync::Arc;

use rustls::pki_types::ServerName;
use rustls::{ClientConfig, RootCertStore};
use tokio::io::{AsyncRead, AsyncWrite};
use tokio::net::TcpStream;
use tokio_rustls::TlsConnector;

use super::endpoint::Endpoint;
use super::error::MailError;

pub(crate) trait MailStream: AsyncRead + AsyncWrite + Unpin + Send {}

impl<T: AsyncRead + AsyncWrite + Unpin + Send> MailStream for T {}

pub(crate) type BoxStream = Box<dyn MailStream>;

pub(crate) type DialFuture<'a> =
    Pin<Box<dyn Future<Output = Result<BoxStream, MailError>> + Send + 'a>>;

pub(crate) trait Dialer: Send + Sync {
    fn dial<'a>(&'a self, endpoint: &'a Endpoint) -> DialFuture<'a>;
}

pub(crate) struct TlsDialer;

fn tls_config(host: &str) -> Result<ClientConfig, MailError> {
    let roots = RootCertStore {
        roots: webpki_roots::TLS_SERVER_ROOTS.to_vec(),
    };
    let provider = Arc::new(rustls::crypto::ring::default_provider());
    let builder = ClientConfig::builder_with_provider(provider)
        .with_safe_default_protocol_versions()
        .map_err(|_| MailError::Failed(format!("{host}: TLS setup failed")))?;
    Ok(builder.with_root_certificates(roots).with_no_client_auth())
}

fn handshake_error(error: std::io::Error, host: &str) -> MailError {
    if error.kind() == std::io::ErrorKind::InvalidData {
        return MailError::HostRefused(format!(
            "{host} did not offer a secure connection with a certificate that checks out"
        ));
    }
    MailError::Network(format!("{host}: the connection failed"))
}

pub(crate) async fn secure(stream: TcpStream, host: &str) -> Result<BoxStream, MailError> {
    let name = ServerName::try_from(host.to_string())
        .map_err(|_| MailError::Refused("use the plain host name of the mail server".into()))?;
    let connector = TlsConnector::from(Arc::new(tls_config(host)?));
    let secured = connector
        .connect(name, stream)
        .await
        .map_err(|error| handshake_error(error, host))?;
    Ok(Box::new(secured))
}

impl Dialer for TlsDialer {
    fn dial<'a>(&'a self, endpoint: &'a Endpoint) -> DialFuture<'a> {
        Box::pin(async move {
            let host = endpoint.host.as_str();
            let stream = TcpStream::connect((host, endpoint.port))
                .await
                .map_err(|_| MailError::Network(format!("{host}: the connection failed")))?;
            secure(stream, host).await
        })
    }
}

#[cfg(test)]
mod tests {
    use tokio::io::AsyncWriteExt;
    use tokio::net::TcpListener;

    use super::*;

    #[tokio::test]
    async fn a_server_that_speaks_plain_text_is_refused() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let address = listener.local_addr().unwrap();
        let server = tokio::spawn(async move {
            let (mut socket, _) = listener.accept().await.unwrap();
            let _ = socket
                .write_all(b"* OK IMAP4rev1 ready, no TLS here at all\r\n")
                .await;
            tokio::time::sleep(std::time::Duration::from_millis(200)).await;
        });
        let stream = TcpStream::connect(address).await.unwrap();
        let Err(error) = secure(stream, "imap.acme.example").await else {
            panic!("plain text must be refused");
        };
        assert_eq!(error.kind(), "host_refused");
        server.abort();
    }
}
