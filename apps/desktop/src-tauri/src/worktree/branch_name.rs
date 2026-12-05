pub const MAX_BRANCH_NAME_LEN: usize = 100;

pub fn branch_name_problem(name: &str) -> Option<&'static str> {
    if let Some(reason) = crate::proc::git::ref_argument_problem(name) {
        return Some(reason);
    }
    if name.starts_with('/') || name.ends_with('/') || name.contains("//") {
        return Some("slash");
    }
    if name.split('/').any(|segment| segment.starts_with('.')) {
        return Some("dot-segment");
    }
    if name.split('/').any(|segment| segment.ends_with(".lock")) {
        return Some("lock-segment");
    }
    if name.ends_with('.') {
        return Some("trailing-dot");
    }
    if name.chars().count() > MAX_BRANCH_NAME_LEN {
        return Some("too-long");
    }
    None
}

#[cfg(test)]
mod tests;
