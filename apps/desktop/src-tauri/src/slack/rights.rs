use serde::Serialize;

use super::channel_info::SlackChannelKind;
use super::PUBLIC_TYPE;

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Rights {
    pub can_read_private: bool,
    pub can_read_direct: bool,
    pub can_read_group_talks: bool,
    pub can_read_my_groups: bool,
    pub can_reply: Option<bool>,
    pub can_react: Option<bool>,
}

const REPLIES: [&str; 2] = ["chat:write", "chat:write:user"];
const REACTS: [&str; 1] = ["reactions:write"];

impl Rights {
    pub(super) fn of_scopes(scopes: Option<&[String]>) -> Self {
        let holds = |wanted: &[&str]| {
            scopes.is_some_and(|held| {
                wanted
                    .iter()
                    .all(|scope| held.iter().any(|name| name == scope))
            })
        };
        let holds_one = |wanted: &[&str]| {
            scopes.map(|held| held.iter().any(|name| wanted.contains(&name.as_str())))
        };
        Self {
            can_read_private: holds(&["groups:read", "groups:history"]),
            can_read_direct: holds(&["im:read", "im:history"]),
            can_read_group_talks: holds(&["mpim:read", "mpim:history"]),
            can_read_my_groups: holds(&["usergroups:read"]),
            can_reply: holds_one(&REPLIES),
            can_react: holds_one(&REACTS),
        }
    }

    pub(super) fn to_read(self) -> Self {
        Self {
            can_reply: None,
            can_react: None,
            ..self
        }
    }

    pub(super) fn writing_like(self, other: Self) -> Self {
        Self {
            can_reply: other.can_reply,
            can_react: other.can_react,
            ..self
        }
    }

    pub(super) fn opens(self, kind: SlackChannelKind) -> bool {
        match kind {
            SlackChannelKind::Public => true,
            SlackChannelKind::Private => self.can_read_private,
            SlackChannelKind::Direct => self.can_read_direct,
            SlackChannelKind::Group => self.can_read_group_talks,
        }
    }

    pub(super) fn channel_types(self) -> &'static str {
        match self.can_read_private {
            true => "public_channel,private_channel",
            false => PUBLIC_TYPE,
        }
    }

    pub(super) fn talk_types(self) -> Option<&'static str> {
        match (self.can_read_direct, self.can_read_group_talks) {
            (true, true) => Some("im,mpim"),
            (true, false) => Some("im"),
            (false, true) => Some("mpim"),
            (false, false) => None,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rights_of(scopes: &[&str]) -> Rights {
        let held: Vec<String> = scopes.iter().map(|scope| scope.to_string()).collect();
        Rights::of_scopes(Some(&held))
    }

    #[test]
    fn a_key_of_before_and_a_silent_slack_open_public_channels_only() {
        let old = rights_of(&["channels:read", "channels:history", "users:read"]);
        for rights in [old, Rights::of_scopes(None)] {
            assert_eq!(rights.to_read(), Rights::default());
            assert!(rights.opens(SlackChannelKind::Public));
            assert!(!rights.opens(SlackChannelKind::Private));
            assert!(!rights.opens(SlackChannelKind::Direct));
            assert!(!rights.opens(SlackChannelKind::Group));
            assert_eq!(rights.channel_types(), "public_channel");
            assert_eq!(rights.talk_types(), None);
        }
    }

    #[test]
    fn half_a_permission_opens_nothing() {
        assert_eq!(
            rights_of(&["groups:read", "im:history", "mpim:read"]).to_read(),
            Rights::default()
        );
    }

    #[test]
    fn each_permission_opens_its_own_kind_and_no_other() {
        let private = rights_of(&["groups:read", "groups:history"]);
        assert!(private.opens(SlackChannelKind::Private));
        assert!(!private.opens(SlackChannelKind::Direct));
        assert_eq!(private.channel_types(), "public_channel,private_channel");
        let direct = rights_of(&["im:read", "im:history"]);
        assert!(!direct.opens(SlackChannelKind::Private));
        assert_eq!(direct.talk_types(), Some("im"));
        let talks = rights_of(&["mpim:read", "mpim:history", "im:read", "im:history"]);
        assert!(talks.opens(SlackChannelKind::Group));
        assert_eq!(talks.talk_types(), Some("im,mpim"));
        assert!(rights_of(&["usergroups:read"]).can_read_my_groups);
    }

    #[test]
    fn a_key_may_write_what_its_scopes_say_and_a_silent_slack_says_nothing() {
        for (scopes, can_reply, can_react) in [
            (&["channels:history"] as &[&str], false, false),
            (&["chat:write"], true, false),
            (&["chat:write:user"], true, false),
            (&["chat:write:bot"], false, false),
            (&["reactions:write"], false, true),
            (&["chat:write", "reactions:write"], true, true),
        ] {
            let rights = rights_of(scopes);
            assert_eq!(rights.can_reply, Some(can_reply), "{scopes:?}");
            assert_eq!(rights.can_react, Some(can_react), "{scopes:?}");
        }
        let silent = Rights::of_scopes(None);
        assert_eq!((silent.can_reply, silent.can_react), (None, None));
        let wire = serde_json::to_value(silent).expect("the rights");
        assert_eq!(wire["canReply"], serde_json::Value::Null);
        assert_eq!(wire["canReact"], serde_json::Value::Null);
    }
}
