use serde::Serialize;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum Kind {
    App,
    Browser,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct Family {
    pub key: &'static str,
    pub label: &'static str,
    pub kind: Kind,
    pub bundle_ids: &'static [&'static str],
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct Measured {
    pub key: &'static str,
    pub can_follow_mute: bool,
    pub is_pause_only: bool,
}

pub(crate) const MEASURED: &[Measured] = &[];

pub(crate) const FAMILIES: &[Family] = &[
    Family {
        key: "chrome",
        label: "Chrome",
        kind: Kind::Browser,
        bundle_ids: &["com.google.Chrome"],
    },
    Family {
        key: "edge",
        label: "Edge",
        kind: Kind::Browser,
        bundle_ids: &["com.microsoft.edgemac"],
    },
    Family {
        key: "arc",
        label: "Arc",
        kind: Kind::Browser,
        bundle_ids: &["company.thebrowser.Browser"],
    },
    Family {
        key: "brave",
        label: "Brave",
        kind: Kind::Browser,
        bundle_ids: &["com.brave.Browser"],
    },
    Family {
        key: "dia",
        label: "Dia",
        kind: Kind::Browser,
        bundle_ids: &["company.thebrowser.dia"],
    },
    Family {
        key: "comet",
        label: "Comet",
        kind: Kind::Browser,
        bundle_ids: &["ai.perplexity.comet"],
    },
    Family {
        key: "chromium",
        label: "Chromium",
        kind: Kind::Browser,
        bundle_ids: &["org.chromium.Chromium"],
    },
    Family {
        key: "vivaldi",
        label: "Vivaldi",
        kind: Kind::Browser,
        bundle_ids: &["com.vivaldi.Vivaldi"],
    },
    Family {
        key: "opera",
        label: "Opera",
        kind: Kind::Browser,
        bundle_ids: &["com.operasoftware.Opera", "com.operasoftware.OperaGX"],
    },
    Family {
        key: "orion",
        label: "Orion",
        kind: Kind::Browser,
        bundle_ids: &["com.kagi.kagimacOS"],
    },
    Family {
        key: "zen",
        label: "Zen",
        kind: Kind::Browser,
        bundle_ids: &["app.zen-browser.zen"],
    },
    Family {
        key: "firefox",
        label: "Firefox",
        kind: Kind::Browser,
        bundle_ids: &[
            "org.mozilla.firefox",
            "org.mozilla.firefoxdeveloperedition",
            "org.mozilla.nightly",
        ],
    },
    Family {
        key: "safari",
        label: "Safari",
        kind: Kind::Browser,
        bundle_ids: &["com.apple.Safari", "com.apple.SafariTechnologyPreview"],
    },
    Family {
        key: "zoom",
        label: "Zoom",
        kind: Kind::App,
        bundle_ids: &["us.zoom.xos"],
    },
    Family {
        key: "teams",
        label: "Teams",
        kind: Kind::App,
        bundle_ids: &["com.microsoft.teams2", "com.microsoft.teams"],
    },
    Family {
        key: "slack",
        label: "Slack",
        kind: Kind::App,
        bundle_ids: &["com.tinyspeck.slackmacgap"],
    },
    Family {
        key: "discord",
        label: "Discord",
        kind: Kind::App,
        bundle_ids: &["com.hnc.Discord"],
    },
    Family {
        key: "facetime",
        label: "FaceTime",
        kind: Kind::App,
        bundle_ids: &["com.apple.FaceTime"],
    },
    Family {
        key: "webex",
        label: "Webex",
        kind: Kind::App,
        bundle_ids: &[
            "com.cisco.webexmeetingsapp",
            "Cisco-Systems.Spark",
            "com.webex.meetingmanager",
        ],
    },
];

fn is_id_of(bundle_id: &str, root: &str) -> bool {
    let (id, root) = (bundle_id.to_ascii_lowercase(), root.to_ascii_lowercase());
    id == root
        || id
            .strip_prefix(root.as_str())
            .is_some_and(|rest| rest.starts_with('.'))
}

pub(crate) fn family_of(bundle_id: &str) -> Option<&'static Family> {
    FAMILIES.iter().find(|family| {
        family
            .bundle_ids
            .iter()
            .any(|root| is_id_of(bundle_id, root))
    })
}

pub(crate) fn family_of_process(
    owner_bundle_id: Option<&str>,
    bundle_id: Option<&str>,
) -> Option<&'static Family> {
    owner_bundle_id
        .and_then(family_of)
        .or_else(|| bundle_id.and_then(family_of))
}

pub(crate) fn measured_of(measured: &[Measured], key: &str) -> Option<Measured> {
    measured.iter().find(|entry| entry.key == key).copied()
}
