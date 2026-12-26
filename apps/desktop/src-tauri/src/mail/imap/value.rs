use super::reader::Chunk;

const MAX_DEPTH: usize = 32;
const MAX_VALUES: usize = 20_000;

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum Value {
    Nil,
    Atom(String),
    Text(Vec<u8>),
    List(Vec<Value>),
}

impl Value {
    pub(crate) fn atom(&self) -> Option<&str> {
        match self {
            Value::Atom(atom) => Some(atom),
            _ => None,
        }
    }

    pub(crate) fn list(&self) -> Option<&[Value]> {
        match self {
            Value::List(items) => Some(items),
            _ => None,
        }
    }

    pub(crate) fn string(&self) -> Option<String> {
        match self {
            Value::Atom(atom) => Some(atom.clone()),
            Value::Text(bytes) => Some(String::from_utf8_lossy(bytes).into_owned()),
            _ => None,
        }
    }

    pub(crate) fn bytes(&self) -> Option<&[u8]> {
        match self {
            Value::Text(bytes) => Some(bytes),
            Value::Atom(atom) => Some(atom.as_bytes()),
            _ => None,
        }
    }

    pub(crate) fn number(&self) -> Option<u64> {
        self.atom()?.parse().ok()
    }
}

struct Stack {
    open: Vec<Vec<Value>>,
    count: usize,
}

impl Stack {
    fn push(&mut self, value: Value) -> Option<()> {
        self.count += 1;
        if self.count > MAX_VALUES {
            return None;
        }
        self.open.last_mut()?.push(value);
        Some(())
    }

    fn begin(&mut self) -> Option<()> {
        if self.open.len() > MAX_DEPTH {
            return None;
        }
        self.open.push(Vec::new());
        Some(())
    }

    fn end(&mut self) -> Option<()> {
        if self.open.len() < 2 {
            return None;
        }
        let done = self.open.pop()?;
        self.push(Value::List(done))
    }
}

fn quoted(rest: &[u8]) -> Option<(Vec<u8>, usize)> {
    let mut found = Vec::new();
    let mut index = 0;
    while let Some(&byte) = rest.get(index) {
        index += 1;
        if byte == b'"' {
            return Some((found, index));
        }
        if byte == b'\\' {
            found.push(*rest.get(index)?);
            index += 1;
            continue;
        }
        found.push(byte);
    }
    None
}

fn atom_length(rest: &[u8]) -> usize {
    let mut index = 0;
    let mut is_bracketed = false;
    while let Some(&byte) = rest.get(index) {
        match byte {
            b'[' => is_bracketed = true,
            b']' => is_bracketed = false,
            b' ' | b'(' | b')' | b'"' if !is_bracketed => break,
            _ => {}
        }
        index += 1;
    }
    index
}

fn is_literal_marker(rest: &[u8]) -> bool {
    let Some(inner) = rest
        .strip_prefix(b"{")
        .and_then(|rest| rest.strip_suffix(b"}"))
    else {
        return false;
    };
    let inner = inner.strip_suffix(b"+").unwrap_or(inner);
    !inner.is_empty() && inner.iter().all(u8::is_ascii_digit)
}

fn read_text(stack: &mut Stack, text: &[u8], is_before_literal: bool) -> Option<()> {
    let mut index = 0;
    while let Some(&byte) = text.get(index) {
        let rest = &text[index..];
        match byte {
            b' ' => index += 1,
            b'(' => {
                stack.begin()?;
                index += 1;
            }
            b')' => {
                stack.end()?;
                index += 1;
            }
            b'"' => {
                let (found, length) = quoted(&rest[1..])?;
                stack.push(Value::Text(found))?;
                index += 1 + length;
            }
            b'{' if is_before_literal && is_literal_marker(rest) => return Some(()),
            _ => {
                let length = atom_length(rest).max(1);
                let atom = String::from_utf8_lossy(&rest[..length]).into_owned();
                let value = match atom.eq_ignore_ascii_case("NIL") {
                    true => Value::Nil,
                    false => Value::Atom(atom),
                };
                stack.push(value)?;
                index += length;
            }
        }
    }
    Some(())
}

pub(crate) fn parse_values(chunks: &[Chunk]) -> Option<Vec<Value>> {
    let mut stack = Stack {
        open: vec![Vec::new()],
        count: 0,
    };
    for (position, chunk) in chunks.iter().enumerate() {
        match chunk {
            Chunk::Literal(bytes) => stack.push(Value::Text(bytes.clone()))?,
            Chunk::Text(text) => {
                let is_before_literal = matches!(chunks.get(position + 1), Some(Chunk::Literal(_)));
                read_text(&mut stack, text, is_before_literal)?;
            }
        }
    }
    if stack.open.len() != 1 {
        return None;
    }
    stack.open.pop()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn text(line: &str) -> Vec<Chunk> {
        vec![Chunk::Text(line.as_bytes().to_vec())]
    }

    fn atom(value: &str) -> Value {
        Value::Atom(value.to_string())
    }

    #[test]
    fn lists_quotes_nil_and_bracketed_atoms_are_read() {
        let found = parse_values(&text(
            "* 1 FETCH (BODY[HEADER.FIELDS (A B)]<0> NIL \"a \\\"b\\\" (c\")",
        ))
        .unwrap();
        assert_eq!(found[2], atom("FETCH"));
        assert_eq!(
            found[3],
            Value::List(vec![
                atom("BODY[HEADER.FIELDS (A B)]<0>"),
                Value::Nil,
                Value::Text(b"a \"b\" (c".to_vec()),
            ])
        );
    }

    #[test]
    fn a_literal_takes_the_place_of_its_marker() {
        let chunks = vec![
            Chunk::Text(b"(BODY[1] {3}".to_vec()),
            Chunk::Literal(b"a)(".to_vec()),
            Chunk::Text(b" UID 4)".to_vec()),
        ];
        assert_eq!(
            parse_values(&chunks).unwrap(),
            vec![Value::List(vec![
                atom("BODY[1]"),
                Value::Text(b"a)(".to_vec()),
                atom("UID"),
                atom("4"),
            ])]
        );
    }

    #[test]
    fn unbalanced_deep_or_endless_input_is_refused() {
        for line in [
            "((a)".to_string(),
            "a))".to_string(),
            "\"open".to_string(),
            "(".repeat(100_000),
            format!("{}{}", "(".repeat(40), ")".repeat(40)),
            "a ".repeat(MAX_VALUES + 1),
        ] {
            assert_eq!(parse_values(&text(&line)), None);
        }
    }
}
