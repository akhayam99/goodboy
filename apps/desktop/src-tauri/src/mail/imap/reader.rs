use tokio::io::{AsyncRead, AsyncReadExt};

pub(crate) const MAX_LINE_BYTES: usize = 2 * 1024 * 1024;
pub(crate) const MAX_LITERAL_BYTES: usize = 2 * 1024 * 1024;
pub(crate) const MAX_RESPONSE_BYTES: usize = 4 * 1024 * 1024;
pub(crate) const MAX_SESSION_BYTES: usize = 96 * 1024 * 1024;
const MAX_LITERALS: usize = 200;
const MAX_DRAINED_BYTES: usize = 32 * 1024 * 1024;
const MAX_DRAINED_LITERALS: usize = 10_000;
const CHUNK_BYTES: usize = 16 * 1024;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum ReadError {
    Closed,
    TooBig,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum Chunk {
    Text(Vec<u8>),
    Literal(Vec<u8>),
}

#[derive(Default)]
pub(crate) struct Buffer {
    held: Vec<u8>,
    start: usize,
    scanned: usize,
    total: usize,
}

fn literal_length(line: &[u8]) -> Option<Result<usize, ReadError>> {
    let inner = line.strip_suffix(b"}")?;
    let inner = inner.strip_suffix(b"+").unwrap_or(inner);
    let open = inner.iter().rposition(|byte| *byte == b'{')?;
    let digits = &inner[open + 1..];
    if digits.is_empty() || !digits.iter().all(u8::is_ascii_digit) {
        return None;
    }
    let length = std::str::from_utf8(digits)
        .ok()
        .and_then(|digits| digits.parse().ok());
    Some(length.ok_or(ReadError::TooBig))
}

impl Buffer {
    pub(crate) fn renew_allowance(&mut self) {
        self.total = 0;
    }

    async fn more<S: AsyncRead + Unpin>(&mut self, stream: &mut S) -> Result<(), ReadError> {
        if self.start > 0 {
            self.held.drain(..self.start);
            self.scanned -= self.start.min(self.scanned);
            self.start = 0;
        }
        let mut chunk = [0u8; CHUNK_BYTES];
        let count = stream
            .read(&mut chunk)
            .await
            .map_err(|_| ReadError::Closed)?;
        if count == 0 {
            return Err(ReadError::Closed);
        }
        self.total = self.total.saturating_add(count);
        if self.total > MAX_SESSION_BYTES {
            return Err(ReadError::TooBig);
        }
        self.held.extend_from_slice(&chunk[..count]);
        Ok(())
    }

    pub(crate) async fn line<S: AsyncRead + Unpin>(
        &mut self,
        stream: &mut S,
    ) -> Result<Vec<u8>, ReadError> {
        loop {
            let from = self.scanned.max(self.start);
            if let Some(found) = self.held[from..].iter().position(|byte| *byte == b'\n') {
                let end = from + found;
                if end - self.start > MAX_LINE_BYTES {
                    return Err(ReadError::TooBig);
                }
                let line = &self.held[self.start..end];
                let line = line.strip_suffix(b"\r").unwrap_or(line).to_vec();
                self.start = end + 1;
                self.scanned = self.start;
                return Ok(line);
            }
            self.scanned = self.held.len();
            if self.held.len() - self.start > MAX_LINE_BYTES {
                return Err(ReadError::TooBig);
            }
            self.more(stream).await?;
        }
    }

    async fn exact<S: AsyncRead + Unpin>(
        &mut self,
        stream: &mut S,
        length: usize,
    ) -> Result<Vec<u8>, ReadError> {
        while self.held.len() - self.start < length {
            self.more(stream).await?;
        }
        let found = self.held[self.start..self.start + length].to_vec();
        self.start += length;
        self.scanned = self.start;
        Ok(found)
    }

    async fn discard<S: AsyncRead + Unpin>(
        &mut self,
        stream: &mut S,
        length: usize,
    ) -> Result<(), ReadError> {
        let mut left = length;
        loop {
            let taken = left.min(self.held.len() - self.start);
            self.start += taken;
            self.scanned = self.start;
            left -= taken;
            if left == 0 {
                return Ok(());
            }
            self.more(stream).await?;
        }
    }

    pub(crate) async fn response<S: AsyncRead + Unpin>(
        &mut self,
        stream: &mut S,
    ) -> Result<Vec<Chunk>, ReadError> {
        let mut chunks = Vec::new();
        let mut size = 0usize;
        let mut literals = 0usize;
        let mut drained = 0usize;
        let mut is_over = false;
        loop {
            let line = self.line(stream).await?;
            size = size.saturating_add(line.len());
            let literal = literal_length(&line);
            if !is_over {
                chunks.push(Chunk::Text(line));
            }
            let Some(length) = literal else {
                if is_over {
                    chunks.clear();
                }
                return Ok(chunks);
            };
            let length = length?;
            literals += 1;
            size = size.saturating_add(length);
            is_over = is_over
                || length > MAX_LITERAL_BYTES
                || size > MAX_RESPONSE_BYTES
                || literals > MAX_LITERALS;
            if !is_over {
                chunks.push(Chunk::Literal(self.exact(stream, length).await?));
                continue;
            }
            drained = drained.saturating_add(length);
            if drained > MAX_DRAINED_BYTES || literals > MAX_DRAINED_LITERALS {
                return Err(ReadError::TooBig);
            }
            self.discard(stream, length).await?;
        }
    }
}
