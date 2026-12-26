pub(super) const SEQUENCE: u8 = 0x30;
pub(super) const OBJECT_ID: u8 = 0x06;
pub(super) const OCTET_STRING: u8 = 0x04;
pub(super) const IA5_STRING: u8 = 0x16;
const CONSTRUCTED: u8 = 0x20;
const MAX_LENGTH_BYTES: usize = 4;
const MAX_CHILDREN: usize = 64;

#[derive(Clone, Copy, Debug)]
pub(super) struct Value<'a> {
    pub tag: u8,
    pub content: &'a [u8],
}

impl<'a> Value<'a> {
    pub(super) fn is_constructed(self) -> bool {
        self.tag & CONSTRUCTED != 0
    }

    pub(super) fn children(self) -> Vec<Value<'a>> {
        let mut found = Vec::new();
        let mut rest = self.content;
        while let Some((value, next)) = read(rest) {
            if found.len() == MAX_CHILDREN {
                break;
            }
            found.push(value);
            rest = next;
        }
        found
    }

    pub(super) fn child(self, tag: u8) -> Option<Value<'a>> {
        self.children().into_iter().find(|value| value.tag == tag)
    }
}

pub(super) fn read(input: &[u8]) -> Option<(Value<'_>, &[u8])> {
    let (&tag, rest) = input.split_first()?;
    if tag & 0x1f == 0x1f {
        return None;
    }
    let (&first, rest) = rest.split_first()?;
    let (length, rest) = length_of(first, rest)?;
    if length > rest.len() {
        return None;
    }
    let (content, rest) = rest.split_at(length);
    Some((Value { tag, content }, rest))
}

fn length_of(first: u8, rest: &[u8]) -> Option<(usize, &[u8])> {
    if first < 0x80 {
        return Some((usize::from(first), rest));
    }
    let count = usize::from(first & 0x7f);
    if count == 0 || count > MAX_LENGTH_BYTES || count > rest.len() {
        return None;
    }
    let (digits, rest) = rest.split_at(count);
    let length = digits.iter().try_fold(0usize, |total, digit| {
        total.checked_mul(256)?.checked_add(usize::from(*digit))
    })?;
    Some((length, rest))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_length_past_the_input_is_refused() {
        for input in [
            &[][..],
            &[0x30][..],
            &[0x30, 0x05, 0x00][..],
            &[0x30, 0x80, 0x00, 0x00][..],
            &[0x30, 0x84, 0xff, 0xff, 0xff, 0xff][..],
            &[0x30, 0x85, 1, 1, 1, 1, 1][..],
            &[0x30, 0x82, 0x01][..],
            &[0x1f, 0x01, 0x00][..],
        ] {
            assert!(read(input).is_none(), "accepted {input:02x?}");
        }
    }

    #[test]
    fn a_long_length_is_read() {
        let mut input = vec![0x04, 0x81, 0x90];
        input.extend([7u8; 0x90]);
        let (value, rest) = read(&input).unwrap();
        assert_eq!(value.content.len(), 0x90);
        assert!(rest.is_empty());
    }
}
