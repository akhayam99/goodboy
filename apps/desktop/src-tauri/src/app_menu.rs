use serde::Serialize;
use tauri::menu::{
    AboutMetadata, Menu, MenuItem, PredefinedMenuItem, Submenu, HELP_SUBMENU_ID, WINDOW_SUBMENU_ID,
};
use tauri::{AppHandle, Emitter, EventTarget, Manager, Runtime};

pub const MENU_EVENT: &str = "goodboy://menu";

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
enum Native {
    About,
    Services,
    Hide,
    HideOthers,
    ShowAll,
    Undo,
    Redo,
    Cut,
    Copy,
    Paste,
    SelectAll,
    FullScreen,
    Minimize,
    Zoom,
    BringAllToFront,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct Command {
    id: &'static str,
    label: &'static str,
    combo: Option<&'static str>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Row {
    Command(Command),
    Native(Native),
    Quit,
    Separator,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Title {
    AppName,
    Text(&'static str),
}

struct Section {
    id: Option<&'static str>,
    title: Title,
    rows: &'static [Row],
}

const fn command(id: &'static str, label: &'static str, combo: Option<&'static str>) -> Row {
    Row::Command(Command { id, label, combo })
}

const fn native(item: Native) -> Row {
    Row::Native(item)
}

const SEPARATOR: Row = Row::Separator;

const QUIT_ID: &str = "app.quit";

const QUIT_COMBO: &str = "cmd+KeyQ";

const APP_ROWS: &[Row] = &[
    native(Native::About),
    command("menu.checkForUpdates", "Check for Updates…", None),
    SEPARATOR,
    command("settings.open", "Settings…", Some("cmd+Comma")),
    SEPARATOR,
    native(Native::Services),
    SEPARATOR,
    native(Native::Hide),
    native(Native::HideOthers),
    native(Native::ShowAll),
    SEPARATOR,
    Row::Quit,
];

const FILE_ROWS: &[Row] = &[
    command("session.new", "New Session", Some("cmd+KeyN")),
    command("chat.new", "New Chat", Some("cmd+shift+KeyN")),
    command("menu.newTerminal", "New Terminal", None),
    command("menu.newWorkspace", "New Workspace…", None),
    SEPARATOR,
    command("search.open", "Search Everything", Some("cmd+shift+KeyF")),
    SEPARATOR,
    command("app.close", "Close", Some("cmd+KeyW")),
    command("slot.close", "Close the panel", Some("cmd+shift+KeyW")),
];

const EDIT_ROWS: &[Row] = &[
    native(Native::Undo),
    native(Native::Redo),
    SEPARATOR,
    native(Native::Cut),
    native(Native::Copy),
    native(Native::Paste),
    native(Native::SelectAll),
    SEPARATOR,
    command("find.view", "Find", Some("cmd+KeyF")),
];

const VIEW_ROWS: &[Row] = &[
    command(
        "sessions.toggle",
        "Show or Hide the Sidebar",
        Some("cmd+KeyB"),
    ),
    command("palette.open", "Search or Run", Some("cmd+KeyK")),
    command(
        "dock.maximize",
        "Maximize or restore the panel",
        Some("cmd+shift+Enter"),
    ),
    command("menu.resetPanels", "Reset Panel Layout", None),
    SEPARATOR,
    command("zoom.in", "Zoom In", Some("cmd+Equal")),
    command("zoom.out", "Zoom Out", Some("cmd+Minus")),
    command("zoom.reset", "Actual Size", Some("cmd+Digit0")),
    SEPARATOR,
    command("view.reload", "Reload", Some("cmd+KeyR")),
    command("menu.reloadApp", "Reload Goodboy", None),
    native(Native::FullScreen),
];

const GO_ROWS: &[Row] = &[
    command("nav.back", "Back", Some("cmd+BracketLeft")),
    command("nav.forward", "Forward", Some("cmd+BracketRight")),
    SEPARATOR,
    command("menu.home", "Home", None),
    command("place.2", "Board", Some("ctrl+Digit2")),
    command("menu.tasks", "Tasks", None),
    command("menu.chat", "Chat", None),
    command("menu.mail", "Mail", None),
    command("menu.team", "Team", None),
    command("menu.calendar", "Calendar", None),
    command("menu.workspace", "Workspace", None),
    command("menu.connections", "Accounts", None),
    SEPARATOR,
    command("menu.workflows", "Workflows", None),
    command("menu.impact", "Impact", None),
    command("menu.notifications", "Notifications", None),
    SEPARATOR,
    command(
        "terminal.studio",
        "Show or Hide Terminal",
        Some("ctrl+Backquote"),
    ),
    command("menu.browser", "Show or Hide Browser", None),
];

const WINDOW_ROWS: &[Row] = &[
    native(Native::Minimize),
    native(Native::Zoom),
    SEPARATOR,
    native(Native::BringAllToFront),
];

const HELP_ROWS: &[Row] = &[
    command("menu.guide", "Guide", None),
    command("menu.whatsNew", "What's New", None),
    command(
        "settings.shortcuts",
        "Keyboard Shortcuts",
        Some("cmd+Slash"),
    ),
    SEPARATOR,
    command("menu.reportBug", "Report a Bug", None),
];

const SECTIONS: &[Section] = &[
    Section {
        id: None,
        title: Title::AppName,
        rows: APP_ROWS,
    },
    Section {
        id: None,
        title: Title::Text("File"),
        rows: FILE_ROWS,
    },
    Section {
        id: None,
        title: Title::Text("Edit"),
        rows: EDIT_ROWS,
    },
    Section {
        id: None,
        title: Title::Text("View"),
        rows: VIEW_ROWS,
    },
    Section {
        id: None,
        title: Title::Text("Go"),
        rows: GO_ROWS,
    },
    Section {
        id: Some(WINDOW_SUBMENU_ID),
        title: Title::Text("Window"),
        rows: WINDOW_ROWS,
    },
    Section {
        id: Some(HELP_SUBMENU_ID),
        title: Title::Text("Help"),
        rows: HELP_ROWS,
    },
];

#[derive(Clone, Serialize)]
struct MenuCommandPayload {
    id: &'static str,
}

fn commands() -> impl Iterator<Item = Command> {
    SECTIONS
        .iter()
        .flat_map(|section| section.rows.iter())
        .filter_map(|row| match row {
            Row::Command(command) => Some(*command),
            _ => None,
        })
}

fn command_id(id: &str) -> Option<&'static str> {
    commands()
        .find(|command| command.id == id)
        .map(|command| command.id)
}

fn about_metadata<R: Runtime>(app: &AppHandle<R>) -> AboutMetadata<'static> {
    let package = app.package_info();
    let config = app.config();
    AboutMetadata {
        name: Some(package.name.clone()),
        version: Some(package.version.to_string()),
        copyright: config.bundle.copyright.clone(),
        authors: config
            .bundle
            .publisher
            .clone()
            .map(|publisher| vec![publisher]),
        ..Default::default()
    }
}

fn native_item<R: Runtime>(
    app: &AppHandle<R>,
    item: Native,
) -> tauri::Result<PredefinedMenuItem<R>> {
    match item {
        Native::About => PredefinedMenuItem::about(app, None, Some(about_metadata(app))),
        Native::Services => PredefinedMenuItem::services(app, None),
        Native::Hide => PredefinedMenuItem::hide(app, None),
        Native::HideOthers => PredefinedMenuItem::hide_others(app, None),
        Native::ShowAll => PredefinedMenuItem::show_all(app, None),
        Native::Undo => PredefinedMenuItem::undo(app, None),
        Native::Redo => PredefinedMenuItem::redo(app, None),
        Native::Cut => PredefinedMenuItem::cut(app, None),
        Native::Copy => PredefinedMenuItem::copy(app, None),
        Native::Paste => PredefinedMenuItem::paste(app, None),
        Native::SelectAll => PredefinedMenuItem::select_all(app, None),
        Native::FullScreen => PredefinedMenuItem::fullscreen(app, None),
        Native::Minimize => PredefinedMenuItem::minimize(app, None),
        Native::Zoom => PredefinedMenuItem::maximize(app, None),
        Native::BringAllToFront => PredefinedMenuItem::bring_all_to_front(app, None),
    }
}

fn append_row<R: Runtime>(app: &AppHandle<R>, submenu: &Submenu<R>, row: Row) -> tauri::Result<()> {
    match row {
        Row::Command(command) => submenu.append(&MenuItem::with_id(
            app,
            command.id,
            command.label,
            true,
            command.combo,
        )?),
        Row::Native(item) => submenu.append(&native_item(app, item)?),
        Row::Quit => submenu.append(&MenuItem::with_id(
            app,
            QUIT_ID,
            format!("Quit {}", app.package_info().name),
            true,
            Some(QUIT_COMBO),
        )?),
        Row::Separator => submenu.append(&PredefinedMenuItem::separator(app)?),
    }
}

fn section_title<R: Runtime>(app: &AppHandle<R>, title: Title) -> String {
    match title {
        Title::AppName => app.package_info().name.clone(),
        Title::Text(text) => text.to_string(),
    }
}

fn build_section<R: Runtime>(app: &AppHandle<R>, section: &Section) -> tauri::Result<Submenu<R>> {
    let title = section_title(app, section.title);
    let submenu = match section.id {
        Some(id) => Submenu::with_id(app, id, title, true)?,
        None => Submenu::new(app, title, true)?,
    };
    for row in section.rows {
        append_row(app, &submenu, *row)?;
    }
    Ok(submenu)
}

pub fn build_menu<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<Menu<R>> {
    let menu = Menu::new(app)?;
    for section in SECTIONS {
        menu.append(&build_section(app, section)?)?;
    }
    Ok(menu)
}

pub fn install(app: &AppHandle) -> tauri::Result<()> {
    app.set_menu(build_menu(app)?)?;
    app.on_menu_event(|app, event| {
        if event.id().as_ref() == QUIT_ID {
            crate::app_quit::request(app);
            return;
        }
        let Some(id) = command_id(event.id().as_ref()) else {
            return;
        };
        emit_to_focused_window(app, MenuCommandPayload { id });
    });
    Ok(())
}

const MAIN_WINDOW: &str = "main";

fn pick_menu_window<'a>(windows: &[(&'a str, bool)]) -> Option<&'a str> {
    windows
        .iter()
        .find(|(_, is_focused)| *is_focused)
        .or_else(|| windows.iter().find(|(label, _)| *label == MAIN_WINDOW))
        .or_else(|| windows.first())
        .map(|(label, _)| *label)
}

fn menu_window_label<R: Runtime>(app: &AppHandle<R>) -> Option<String> {
    let windows = app.windows();
    let mut candidates: Vec<(&str, bool)> = windows
        .values()
        .map(|window| (window.label(), window.is_focused().unwrap_or(false)))
        .collect();
    candidates.sort_by_key(|(label, _)| *label);
    pick_menu_window(&candidates).map(str::to_string)
}

fn emit_to_focused_window<R: Runtime>(app: &AppHandle<R>, payload: MenuCommandPayload) {
    if let Some(label) = menu_window_label(app) {
        let _ = app.emit_to(EventTarget::webview_window(label), MENU_EVENT, payload);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    const MODIFIERS: &[&str] = &["cmd", "shift", "alt", "ctrl"];
    const NAMED_KEYS: &[&str] = &[
        "Comma",
        "Slash",
        "Equal",
        "Minus",
        "BracketLeft",
        "BracketRight",
        "Backquote",
        "Enter",
    ];

    fn is_key_code(code: &str) -> bool {
        let is_letter = code.len() == 4
            && code.starts_with("Key")
            && code.chars().last().is_some_and(|c| c.is_ascii_uppercase());
        let is_digit = code.len() == 6
            && code.starts_with("Digit")
            && code.chars().last().is_some_and(|c| c.is_ascii_digit());
        is_letter || is_digit || NAMED_KEYS.contains(&code)
    }

    fn is_valid_combo(combo: &str) -> bool {
        let parts: Vec<&str> = combo.split('+').collect();
        let Some((key, modifiers)) = parts.split_last() else {
            return false;
        };
        let has_modifier = !modifiers.is_empty();
        let are_known = modifiers.iter().all(|part| MODIFIERS.contains(part));
        let are_unique = modifiers.iter().collect::<HashSet<_>>().len() == modifiers.len();
        has_modifier && are_known && are_unique && is_key_code(key)
    }

    fn titles() -> Vec<Title> {
        SECTIONS.iter().map(|section| section.title).collect()
    }

    #[test]
    fn lays_out_the_seven_menus_in_macos_order() {
        assert_eq!(
            titles(),
            vec![
                Title::AppName,
                Title::Text("File"),
                Title::Text("Edit"),
                Title::Text("View"),
                Title::Text("Go"),
                Title::Text("Window"),
                Title::Text("Help"),
            ]
        );
    }

    #[test]
    fn hands_window_and_help_to_appkit() {
        let ids: Vec<Option<&str>> = SECTIONS.iter().map(|section| section.id).collect();
        assert_eq!(ids[5], Some(WINDOW_SUBMENU_ID));
        assert_eq!(ids[6], Some(HELP_SUBMENU_ID));
        assert!(ids[..5].iter().all(Option::is_none));
    }

    #[test]
    fn gives_every_command_a_unique_id() {
        let ids: Vec<&str> = commands().map(|command| command.id).collect();
        let unique: HashSet<&str> = ids.iter().copied().collect();
        assert_eq!(ids.len(), unique.len());
    }

    #[test]
    fn gives_every_key_a_single_item() {
        let combos: Vec<&str> = commands().filter_map(|command| command.combo).collect();
        let unique: HashSet<&str> = combos.iter().copied().collect();
        assert_eq!(combos.len(), unique.len());
    }

    #[test]
    fn writes_every_accelerator_as_a_registry_combo() {
        let invalid: Vec<&str> = commands()
            .filter_map(|command| command.combo)
            .filter(|combo| !is_valid_combo(combo))
            .collect();
        assert!(invalid.is_empty(), "invalid combos: {invalid:?}");
    }

    #[test]
    fn leaves_undo_and_redo_to_the_predefined_items() {
        assert_eq!(EDIT_ROWS[0], native(Native::Undo));
        assert_eq!(EDIT_ROWS[1], native(Native::Redo));
        let combos: Vec<&str> = commands().filter_map(|command| command.combo).collect();
        assert!(!combos.contains(&"cmd+KeyZ"));
        assert!(!combos.contains(&"cmd+shift+KeyZ"));
    }

    #[test]
    fn owns_close_settings_and_search_with_their_keys() {
        let combo_of = |id: &str| {
            commands()
                .find(|command| command.id == id)
                .and_then(|command| command.combo)
        };
        assert_eq!(combo_of("app.close"), Some("cmd+KeyW"));
        assert_eq!(combo_of("slot.close"), Some("cmd+shift+KeyW"));
        assert_eq!(combo_of("settings.open"), Some("cmd+Comma"));
        assert_eq!(combo_of("find.view"), Some("cmd+KeyF"));
        assert_eq!(combo_of("search.open"), Some("cmd+shift+KeyF"));
        assert_eq!(combo_of("place.2"), Some("ctrl+Digit2"));
    }

    #[test]
    fn reloads_where_you_are_on_command_r_and_goodboy_from_the_menu_only() {
        let row_of = |id: &str| commands().find(|command| command.id == id);
        let view = row_of("view.reload").expect("view.reload row");
        let app = row_of("menu.reloadApp").expect("menu.reloadApp row");
        assert_eq!((view.label, view.combo), ("Reload", Some("cmd+KeyR")));
        assert_eq!((app.label, app.combo), ("Reload Goodboy", None));
        assert!(VIEW_ROWS.contains(&Row::Command(view)));
        assert!(VIEW_ROWS.contains(&Row::Command(app)));
    }

    #[test]
    fn leaves_the_bug_report_and_the_rare_chords_without_a_key() {
        let combos: Vec<&str> = commands().filter_map(|command| command.combo).collect();
        for gone in ["cmd+KeyI", "cmd+shift+KeyR", "cmd+shift+KeyH"] {
            assert!(!combos.contains(&gone), "{gone} is back in the menu");
        }
        let report = commands()
            .find(|command| command.id == "menu.reportBug")
            .expect("menu.reportBug row");
        assert_eq!((report.label, report.combo), ("Report a Bug", None));
    }

    #[test]
    fn leaves_command_j_free_with_no_desk_row() {
        assert!(commands().all(|command| command.id != "session.desk"));
        assert!(commands().all(|command| command.combo != Some("cmd+KeyJ")));
    }

    #[test]
    fn keeps_close_window_out_so_command_w_has_one_item() {
        let natives: Vec<Native> = SECTIONS
            .iter()
            .flat_map(|section| section.rows.iter())
            .filter_map(|row| match row {
                Row::Native(item) => Some(*item),
                _ => None,
            })
            .collect();
        let unique: HashSet<Native> = natives.iter().copied().collect();
        assert_eq!(natives.len(), unique.len());
    }

    #[test]
    fn quits_through_the_ask_and_never_through_the_native_item() {
        assert_eq!(APP_ROWS.last(), Some(&Row::Quit));
        assert!(is_valid_combo(QUIT_COMBO));
        assert_eq!(command_id(QUIT_ID), None);
        assert!(commands().all(|command| command.combo != Some(QUIT_COMBO)));
    }

    #[test]
    fn emits_only_ids_from_the_table() {
        assert_eq!(command_id("settings.open"), Some("settings.open"));
        assert_eq!(command_id("menu.guide"), Some("menu.guide"));
        assert_eq!(command_id("goodboy-close"), None);
        assert_eq!(command_id(""), None);
    }

    #[test]
    fn sends_the_id_as_the_event_payload() {
        let payload = serde_json::to_value(MenuCommandPayload { id: "app.close" }).unwrap();
        assert_eq!(payload, serde_json::json!({ "id": "app.close" }));
        assert_eq!(MENU_EVENT, "goodboy://menu");
    }

    #[test]
    fn picks_the_focused_window_then_main_then_any() {
        assert_eq!(
            pick_menu_window(&[("main", false), ("win-2", true)]),
            Some("win-2")
        );
        assert_eq!(
            pick_menu_window(&[("a", false), ("main", false)]),
            Some("main")
        );
        assert_eq!(pick_menu_window(&[("win-2", false)]), Some("win-2"));
        assert_eq!(pick_menu_window(&[]), None);
    }

    #[test]
    fn sends_a_menu_command_to_the_window_page_and_never_to_a_browser_tab() {
        use std::sync::atomic::{AtomicUsize, Ordering};
        use std::sync::Arc;
        use tauri::{Listener, LogicalPosition, LogicalSize, WebviewBuilder, WebviewUrl};

        let app = tauri::test::mock_app();
        let main = tauri::WebviewWindowBuilder::new(&app, "main", WebviewUrl::default())
            .build()
            .expect("main window");
        main.as_ref()
            .window()
            .add_child(
                WebviewBuilder::new(
                    "browse-0f1e",
                    WebviewUrl::External("https://example.com/".parse().expect("url")),
                ),
                LogicalPosition::new(963.0, 36.0),
                LogicalSize::new(477.0, 864.0),
            )
            .expect("child webview");
        assert!(app.webview_windows().is_empty());

        let heard = Arc::new(AtomicUsize::new(0));
        let counter = Arc::clone(&heard);
        main.listen(MENU_EVENT, move |_| {
            counter.fetch_add(1, Ordering::SeqCst);
        });

        assert_eq!(menu_window_label(app.handle()).as_deref(), Some("main"));
        for _ in 0..3 {
            emit_to_focused_window(app.handle(), MenuCommandPayload { id: "app.close" });
        }
        assert_eq!(heard.load(Ordering::SeqCst), 3);
    }

    #[test]
    fn lists_the_go_menu_in_the_order_of_the_column_then_the_other_pages() {
        let ids: Vec<&str> = GO_ROWS
            .iter()
            .filter_map(|row| match row {
                Row::Command(command) => Some(command.id),
                _ => None,
            })
            .collect();
        assert_eq!(
            ids,
            vec![
                "nav.back",
                "nav.forward",
                "menu.home",
                "place.2",
                "menu.tasks",
                "menu.chat",
                "menu.mail",
                "menu.team",
                "menu.calendar",
                "menu.workspace",
                "menu.connections",
                "menu.workflows",
                "menu.impact",
                "menu.notifications",
                "terminal.studio",
                "menu.browser",
            ]
        );
    }

    #[test]
    fn groups_the_go_menu_as_history_then_places_then_pages_then_tools() {
        let separators: Vec<usize> = GO_ROWS
            .iter()
            .enumerate()
            .filter_map(|(index, row)| (*row == SEPARATOR).then_some(index))
            .collect();
        assert_eq!(separators, vec![2, 12, 16]);
    }

    #[test]
    fn never_starts_or_ends_a_menu_with_a_separator() {
        for section in SECTIONS {
            assert_ne!(section.rows.first(), Some(&SEPARATOR));
            assert_ne!(section.rows.last(), Some(&SEPARATOR));
        }
    }
}
