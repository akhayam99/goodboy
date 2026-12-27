pub(crate) struct Mark(String);

impl Mark {
    pub(crate) fn fresh() -> Self {
        Self(format!("{:032x}", rand::random::<u128>()))
    }

    pub(crate) fn word(&self) -> String {
        self.0.clone()
    }

    pub(crate) fn records<'a>(&self, text: &'a str) -> Vec<Vec<&'a str>> {
        if text.is_empty() {
            return Vec::new();
        }
        let (record, field) = (format!("{}r", self.0), format!("{}f", self.0));
        text.split(record.as_str())
            .map(|found| found.split(field.as_str()).collect())
            .collect()
    }
}
