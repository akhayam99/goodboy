const NAMED_FILES: usize = 3;

pub(super) fn files_in_the_way(stderr: &str) -> Vec<String> {
    let mut files: Vec<String> = Vec::new();
    let mut is_listing = false;
    for line in stderr.lines() {
        if line.starts_with("error:") {
            is_listing = line.contains("would be overwritten")
                || line.contains("would be removed")
                || line.contains("would lose untracked files");
            continue;
        }
        let Some(file) = line.strip_prefix('\t').filter(|_| is_listing) else {
            is_listing = false;
            continue;
        };
        let file = file.trim_end();
        if !file.is_empty() && !files.iter().any(|known| known == file) {
            files.push(file.to_string());
        }
    }
    files
}

pub(super) fn files_in_the_way_sentence(files: &[String]) -> String {
    let named = files
        .iter()
        .take(NAMED_FILES)
        .map(String::as_str)
        .collect::<Vec<_>>()
        .join(", ");
    let rest = match files.len().saturating_sub(NAMED_FILES) {
        0 => String::new(),
        more => format!(" and {more} more"),
    };
    match files.len() {
        1 => format!("The new commits also change {named}. Commit or move your copy, then pull again."),
        _ => format!(
            "The new commits also change {named}{rest}. Commit or move your copies, then pull again."
        ),
    }
}

#[cfg(test)]
mod tests;
