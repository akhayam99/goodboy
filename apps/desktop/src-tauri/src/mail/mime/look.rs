use super::shade::Shade;
use super::sheet::{declarations_of, Declaration, Layers, Sheet};
use std::rc::Rc;

const AWAY_PX: f32 = -500.0;
const TINY_PX: f32 = 3.0;
const TINY_SHARE: f32 = 0.2;
const FAINT: f32 = 0.05;
const PX_IN_POINT: f32 = 1.33;
const CLIPPED_AWAY: [&str; 5] = [
    "rect(0,0,0,0)",
    "rect(0 0 0 0)",
    "rect(0px,0px,0px,0px)",
    "rect(1px,1px,1px,1px)",
    "rect(1px 1px 1px 1px)",
];

#[derive(Clone)]
struct Sight {
    is_gone: bool,
    is_invisible: bool,
    is_tiny: bool,
    ink: Shade,
    ground: Shade,
}

#[derive(Clone)]
pub(super) struct Frame {
    sure: Sight,
    perhaps: Sight,
    pub is_block: bool,
}

pub(super) struct Look {
    sheet: Sheet,
    root: Frame,
    frames: Vec<Frame>,
    is_unsure: bool,
}

pub(super) struct Facts<'a> {
    pub name: &'a str,
    pub id: &'a str,
    pub classes: &'a str,
    pub style: &'a str,
    pub ink: &'a str,
    pub ground: &'a str,
    pub has_picture_ground: bool,
    pub is_hidden: bool,
}

struct Size {
    number: f32,
    unit: String,
}

fn size_of(value: &str) -> Option<Size> {
    let end = value
        .find(|character: char| !(character.is_ascii_digit() || matches!(character, '.' | '-')))
        .unwrap_or(value.len());
    Some(Size {
        number: value[..end].parse().ok()?,
        unit: value[end..].to_string(),
    })
}

fn px_of(value: &str) -> Option<f32> {
    let size = size_of(value)?;
    match size.unit.as_str() {
        "" | "px" => Some(size.number),
        "pt" => Some(size.number * PX_IN_POINT),
        "em" | "rem" => Some(size.number * 16.0),
        _ => None,
    }
}

fn is_nothing(value: Option<&str>) -> bool {
    value
        .and_then(size_of)
        .is_some_and(|size| size.number == 0.0)
}

fn is_tiny_size(value: &str, is_tiny: bool) -> bool {
    let Some(Size { number, unit }) = size_of(value) else {
        let is_kept = matches!(value, "inherit" | "unset" | "smaller" | "larger");
        return is_tiny && is_kept;
    };
    match unit.as_str() {
        "" => number == 0.0,
        "px" => number <= TINY_PX,
        "pt" => number * PX_IN_POINT <= TINY_PX,
        "rem" => number <= TINY_SHARE,
        "em" => is_tiny || number <= TINY_SHARE,
        "%" => is_tiny || number <= TINY_SHARE * 100.0,
        _ => number == 0.0,
    }
}

fn size_in_font(value: &str) -> Option<&str> {
    value
        .split(' ')
        .filter_map(|word| word.split('/').next())
        .find(|word| size_of(word).is_some_and(|size| size.number == 0.0 || !size.unit.is_empty()))
}

pub(super) fn takes_effect(declaration: &Declaration) -> bool {
    let value = declaration.value.as_str();
    match declaration.name.as_str() {
        "font" => size_in_font(value).is_some(),
        "color" | "-webkit-text-fill-color" => Shade::of(value).is_some(),
        "background" | "background-color" | "background-image" => Shade::of_ground(value).is_some(),
        _ => true,
    }
}

impl Sight {
    fn root(ground: Shade) -> Self {
        Self {
            is_gone: false,
            is_invisible: false,
            is_tiny: false,
            ink: Shade::Rgb([0, 0, 0]),
            ground,
        }
    }

    fn is_seen(&self) -> bool {
        !(self.is_gone || self.is_invisible || self.is_tiny || self.ink.is_lost_on(&self.ground))
    }

    fn inside(&self, declarations: &[&Declaration]) -> Self {
        let mut next = self.clone();
        let last = |name: &str| {
            declarations
                .iter()
                .rev()
                .find(|declaration| declaration.name == name)
                .map(|declaration| declaration.value.as_str())
        };
        for declaration in declarations {
            let value = declaration.value.as_str();
            match declaration.name.as_str() {
                "visibility" => next.is_invisible = matches!(value, "hidden" | "collapse"),
                "font-size" => next.is_tiny = is_tiny_size(value, self.is_tiny),
                "font" => {
                    if let Some(size) = size_in_font(value) {
                        next.is_tiny = is_tiny_size(size, self.is_tiny);
                    }
                }
                "color" | "-webkit-text-fill-color" => {
                    next.ink = Shade::of(value).unwrap_or(next.ink);
                }
                "background" | "background-color" | "background-image" => {
                    next.ground = Shade::of_ground(value).unwrap_or(next.ground);
                }
                _ => {}
            }
        }
        let is_clipping = last("overflow").is_some_and(|value| value.contains("hidden"));
        let is_flat = is_nothing(last("max-height"))
            || is_nothing(last("max-width"))
            || (is_clipping && (is_nothing(last("height")) || is_nothing(last("width"))));
        let is_moved_away = [
            "text-indent",
            "left",
            "right",
            "top",
            "margin-left",
            "margin-top",
        ]
        .into_iter()
        .filter_map(|name| px_of(last(name)?))
        .any(|px| px <= AWAY_PX);
        let is_faint =
            last("opacity")
                .and_then(size_of)
                .is_some_and(|size| match size.unit.as_str() {
                    "%" => size.number / 100.0 < FAINT,
                    _ => size.number < FAINT,
                });
        let is_clipped = last("clip").is_some_and(|value| CLIPPED_AWAY.contains(&value))
            || last("clip-path").is_some_and(|value| {
                value.starts_with("inset(50%") || value.starts_with("inset(100%")
            })
            || last("transform").is_some_and(|value| value.contains("scale(0)"));
        next.is_gone |=
            last("display") == Some("none") || is_flat || is_moved_away || is_faint || is_clipped;
        next
    }
}

fn given(name: &str, value: &str) -> Declaration {
    Declaration {
        name: name.to_string(),
        value: value.trim().to_ascii_lowercase(),
        is_important: false,
    }
}

fn in_order<'a>(
    own: &'a [Declaration],
    layers: &'a Layers,
    inline: &'a [Declaration],
) -> Vec<&'a Declaration> {
    let written = |is_important: bool| {
        inline
            .iter()
            .filter(move |declaration| declaration.is_important == is_important)
    };
    own.iter()
        .chain(layers.plain.iter().map(Rc::as_ref))
        .chain(written(false))
        .chain(layers.important.iter().map(Rc::as_ref))
        .chain(written(true))
        .collect()
}

impl Frame {
    pub(super) fn is_gone(&self) -> bool {
        self.sure.is_gone
    }
}

impl Look {
    pub(super) fn of(css: &str) -> Self {
        let frame = Frame {
            sure: Sight::root(Shade::Rgb([255, 255, 255])),
            perhaps: Sight::root(Shade::Unknown),
            is_block: false,
        };
        Self {
            sheet: Sheet::of(css),
            root: frame,
            frames: Vec::new(),
            is_unsure: false,
        }
    }

    fn now(&self) -> &Frame {
        self.frames.last().unwrap_or(&self.root)
    }

    pub(super) fn is_gone(&self) -> bool {
        self.now().is_gone()
    }

    pub(super) fn is_seen(&mut self) -> bool {
        let Frame { sure, perhaps, .. } = self.now();
        let (is_seen, is_perhaps_seen) = (sure.is_seen(), perhaps.is_seen());
        self.is_unsure |= is_seen != is_perhaps_seen;
        is_seen
    }

    pub(super) fn is_unsure(&self) -> bool {
        self.is_unsure || self.sheet.is_unsure
    }

    pub(super) fn give_up(&mut self) {
        self.is_unsure = true;
    }

    pub(super) fn frame_of(&mut self, facts: &Facts<'_>) -> Frame {
        let mut own = Vec::new();
        if facts.is_hidden {
            own.push(given("display", "none"));
        }
        if !facts.ink.is_empty() {
            own.push(given("color", facts.ink));
        }
        if !facts.ground.is_empty() {
            own.push(given("background-color", facts.ground));
        }
        if facts.has_picture_ground {
            own.push(given("background-image", "url()"));
        }
        let inline = declarations_of(facts.style);
        self.is_unsure |= inline.is_unsure;
        let parent = self.now().clone();
        let found = self.sheet.found_for(facts.name, facts.id, facts.classes);
        let sure = in_order(&own, &found.sure, &inline.kept);
        let every = in_order(&own, &found.every, &inline.kept);
        let is_block = sure
            .iter()
            .rev()
            .find(|declaration| declaration.name == "display")
            .is_some_and(|declaration| {
                matches!(
                    declaration.value.as_str(),
                    "block" | "table" | "flex" | "grid"
                )
            });
        Frame {
            sure: parent.sure.inside(&sure),
            perhaps: parent.perhaps.inside(&every),
            is_block,
        }
    }

    pub(super) fn enter(&mut self, frame: Frame) {
        self.frames.push(frame);
    }

    pub(super) fn close_to(&mut self, depth: usize) {
        self.frames.truncate(depth);
    }
}

#[cfg(test)]
mod tests;
