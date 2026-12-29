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
}

impl Rights {
    pub(super) fn of_scopes(scopes: Option<&[String]>) -> Self {
        let holds = |wanted: &[&str]| {
            scopes.is_some_and(|held| {
                wanted
                    .iter()
                    .all(|scope| held.iter().any(|name| name == scope))
            })
        };
        Self {
            can_read_private: holds(&["groups:read", "groups:history"]),
            can_read_direct: holds(&["im:read", "im:history"]),
            can_read_group_talks: holds(&["mpim:read", "mpim:history"]),
            can_read_my_groups: holds(&["usergroups:read"]),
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
            assert_eq!(rights, Rights::default());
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
            rights_of(&["groups:read", "im:history", "mpim:read"]),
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
}
