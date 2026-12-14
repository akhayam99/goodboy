use serde::Deserialize;

#[derive(Debug, Deserialize, Clone, Default, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct RoleToolsArgs {
    #[serde(default)]
    pub tools: Vec<String>,
    #[serde(default)]
    pub allowed: Vec<String>,
    #[serde(default)]
    pub denied: Vec<String>,
    #[serde(default)]
    pub is_grant_only: bool,
}

impl RoleToolsArgs {
    pub(crate) fn has_shell(&self) -> bool {
        self.tools.iter().any(|tool| tool == "Bash")
    }
}

pub(crate) fn grant_only(role_tools: Option<&RoleToolsArgs>) -> Option<&RoleToolsArgs> {
    role_tools.filter(|tools| tools.is_grant_only && !tools.tools.is_empty())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_grant_only_set_needs_a_tool_list() {
        let empty = RoleToolsArgs {
            is_grant_only: true,
            ..RoleToolsArgs::default()
        };
        assert!(grant_only(Some(&empty)).is_none());
        let listed = RoleToolsArgs {
            tools: vec!["Read".to_string(), "Bash".to_string()],
            is_grant_only: true,
            ..RoleToolsArgs::default()
        };
        assert!(grant_only(Some(&listed)).is_some_and(RoleToolsArgs::has_shell));
        assert!(grant_only(None).is_none());
    }
}
