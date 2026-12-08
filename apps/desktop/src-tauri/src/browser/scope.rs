const WORKSPACE_SCOPE_PREFIX: &str = "workspace:";

pub(crate) fn is_workspace_scope(scope: &str) -> bool {
    scope.starts_with(WORKSPACE_SCOPE_PREFIX)
}

#[cfg(test)]
mod tests {
    use super::is_workspace_scope;

    #[test]
    fn tells_a_workspace_scope_from_a_session_id() {
        assert!(is_workspace_scope("workspace:harborline"));
        assert!(!is_workspace_scope("harborline"));
        assert!(!is_workspace_scope("session-workspace:harborline"));
    }
}
