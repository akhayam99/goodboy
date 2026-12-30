use serde::Deserialize;

use super::line::Line;
use super::{slack_call, SlackCallSpec, SlackError};

#[derive(Debug, Deserialize)]
struct UserGroupRaw {
    #[serde(default)]
    id: String,
    #[serde(default)]
    users: Vec<String>,
}

pub(super) async fn groups_of(line: &Line, user_id: &str) -> Result<Vec<String>, SlackError> {
    let envelope = line
        .send(slack_call(&line.base, &SlackCallSpec::UserGroups))
        .await?;
    let groups: Vec<UserGroupRaw> =
        serde_json::from_value(envelope.get("usergroups").cloned().unwrap_or_default())
            .map_err(|error| SlackError::InvalidShape(error.to_string()))?;
    Ok(groups
        .into_iter()
        .filter(|group| !group.id.is_empty() && group.users.iter().any(|user| user == user_id))
        .map(|group| group.id)
        .collect())
}
