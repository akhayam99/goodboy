use std::io::{self, Read, Write};

pub(crate) const MAX_HEADER_BYTES: usize = 64 * 1024;
const SAMPLE_BYTES: usize = 4;

pub(crate) enum Inbox<T> {
    Frame(T),
    Closed,
}

pub(crate) fn invalid(message: &str) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, message.to_string())
}

pub(crate) fn write_frame(
    writer: &mut impl Write,
    header: &[u8],
    samples: &[f32],
) -> io::Result<()> {
    if header.len() > MAX_HEADER_BYTES {
        return Err(invalid("the frame header is too large"));
    }
    let mut frame = Vec::with_capacity(4 + header.len() + samples.len() * SAMPLE_BYTES);
    frame.extend_from_slice(&(header.len() as u32).to_le_bytes());
    frame.extend_from_slice(header);
    for sample in samples {
        frame.extend_from_slice(&sample.to_le_bytes());
    }
    writer.write_all(&frame)?;
    writer.flush()
}

pub(crate) fn read_header(reader: &mut impl Read) -> io::Result<Option<Vec<u8>>> {
    let mut length = [0_u8; 4];
    match reader.read_exact(&mut length) {
        Ok(()) => {}
        Err(error) if error.kind() == io::ErrorKind::UnexpectedEof => return Ok(None),
        Err(error) => return Err(error),
    }
    let length = u32::from_le_bytes(length) as usize;
    if length == 0 || length > MAX_HEADER_BYTES {
        return Err(invalid("the frame header has an unreasonable size"));
    }
    let mut header = vec![0_u8; length];
    reader.read_exact(&mut header)?;
    Ok(Some(header))
}

pub(crate) fn read_samples(
    reader: &mut impl Read,
    count: usize,
    max_count: usize,
) -> io::Result<Vec<f32>> {
    if count > max_count {
        return Err(invalid("the audio payload is too large"));
    }
    let mut bytes = vec![0_u8; count * SAMPLE_BYTES];
    reader.read_exact(&mut bytes)?;
    Ok(bytes
        .chunks_exact(SAMPLE_BYTES)
        .map(|chunk| f32::from_le_bytes([chunk[0], chunk[1], chunk[2], chunk[3]]))
        .collect())
}

pub(crate) fn listen<R, T>(
    mut stdout: R,
    thread_name: &str,
    mut read: impl FnMut(&mut R) -> io::Result<Option<T>> + Send + 'static,
    mut deliver: impl FnMut(Inbox<T>) -> bool + Send + 'static,
) -> io::Result<()>
where
    R: Read + Send + 'static,
    T: Send + 'static,
{
    std::thread::Builder::new()
        .name(thread_name.to_string())
        .spawn(move || loop {
            match read(&mut stdout) {
                Ok(Some(frame)) => {
                    if !deliver(Inbox::Frame(frame)) {
                        return;
                    }
                }
                Ok(None) | Err(_) => {
                    let _ = deliver(Inbox::Closed);
                    return;
                }
            }
        })
        .map(|_| ())
}

#[cfg(test)]
mod tests {
    use std::sync::mpsc::channel;

    use super::*;

    #[test]
    fn a_frame_is_a_length_prefixed_header_then_little_endian_samples() {
        let mut bytes = Vec::new();
        write_frame(&mut bytes, b"{\"id\":2}", &[1.0, -1.0]).expect("write");
        let mut reader = bytes.as_slice();
        assert_eq!(
            read_header(&mut reader).expect("header"),
            Some(b"{\"id\":2}".to_vec())
        );
        assert_eq!(
            read_samples(&mut reader, 2, 2).expect("samples"),
            vec![1.0, -1.0]
        );
        assert_eq!(read_header(&mut reader).expect("end"), None);
    }

    #[test]
    fn an_oversized_header_is_refused_both_ways() {
        let mut bytes = (MAX_HEADER_BYTES as u32 + 1).to_le_bytes().to_vec();
        bytes.extend_from_slice(&[0; 8]);
        assert!(read_header(&mut bytes.as_slice()).is_err());
        let header = vec![b'x'; MAX_HEADER_BYTES + 1];
        assert!(write_frame(&mut Vec::new(), &header, &[]).is_err());
    }

    #[test]
    fn a_payload_over_the_limit_or_cut_short_is_an_error() {
        let bytes = 1.0_f32.to_le_bytes();
        assert!(read_samples(&mut bytes.as_slice(), 2, 1).is_err());
        assert!(read_samples(&mut bytes.as_slice(), 2, 2).is_err());
    }

    #[test]
    fn the_listener_delivers_every_frame_and_then_the_close() {
        let mut bytes = Vec::new();
        write_frame(&mut bytes, b"a", &[]).expect("write");
        write_frame(&mut bytes, b"b", &[]).expect("write");
        let (sender, inbox) = channel();
        listen(
            std::io::Cursor::new(bytes),
            "helper-frames-test",
            |reader| read_header(reader),
            move |frame| sender.send(frame).is_ok(),
        )
        .expect("listen");
        let mut seen = Vec::new();
        loop {
            match inbox.recv().expect("inbox") {
                Inbox::Frame(header) => seen.push(header),
                Inbox::Closed => break,
            }
        }
        assert_eq!(seen, vec![b"a".to_vec(), b"b".to_vec()]);
    }
}
