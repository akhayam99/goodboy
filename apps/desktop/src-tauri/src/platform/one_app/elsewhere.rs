use tauri::AppHandle;

pub(crate) struct Place;

impl Place {
    pub(crate) fn is_drawn_by(&self, _app: &AppHandle) {}

    pub(crate) fn leave(&self) {}
}

pub(crate) fn take(_database: &std::path::Path) -> Option<Place> {
    Some(Place)
}
