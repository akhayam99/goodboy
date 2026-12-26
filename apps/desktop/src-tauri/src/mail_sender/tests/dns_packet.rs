pub(in crate::mail_sender) struct Packet {
    id: u16,
    flags: u16,
    question: Vec<u8>,
    answers: Vec<u8>,
    count: u16,
}

fn encoded(name: &str) -> Vec<u8> {
    let mut bytes = Vec::new();
    for label in name.split('.') {
        bytes.push(label.len() as u8);
        bytes.extend(label.as_bytes());
    }
    bytes.push(0);
    bytes
}

impl Packet {
    pub(in crate::mail_sender) fn answering(id: u16, name: &str) -> Self {
        let mut question = encoded(name);
        question.extend([0, 16, 0, 1]);
        Self {
            id,
            flags: 0x8180,
            question,
            answers: Vec::new(),
            count: 0,
        }
    }

    pub(in crate::mail_sender) fn code(mut self, code: u16) -> Self {
        self.flags |= code;
        self
    }

    pub(in crate::mail_sender) fn truncated(mut self) -> Self {
        self.flags |= 0x0200;
        self
    }

    pub(in crate::mail_sender) fn raw_answers(mut self, count: u16, bytes: &[u8]) -> Self {
        self.count = count;
        self.answers.extend_from_slice(bytes);
        self
    }

    fn record(mut self, owner: &str, kind: u16, data: &[u8]) -> Self {
        self.answers.extend(encoded(owner));
        for field in [kind, 1, 0, 60, data.len() as u16] {
            self.answers.extend(field.to_be_bytes());
        }
        self.answers.extend_from_slice(data);
        self.count += 1;
        self
    }

    pub(in crate::mail_sender) fn text(self, owner: &str, strings: &[&str]) -> Self {
        let data: Vec<u8> = strings
            .iter()
            .flat_map(|part| [&[part.len() as u8][..], part.as_bytes()].concat())
            .collect();
        self.record(owner, 16, &data)
    }

    pub(in crate::mail_sender) fn alias(self, owner: &str, target: &str) -> Self {
        let data = encoded(target);
        self.record(owner, 5, &data)
    }

    pub(in crate::mail_sender) fn bytes(&self) -> Vec<u8> {
        let mut bytes = Vec::new();
        for field in [self.id, self.flags, 1, self.count, 0, 0] {
            bytes.extend(field.to_be_bytes());
        }
        bytes.extend(&self.question);
        bytes.extend(&self.answers);
        bytes
    }
}
