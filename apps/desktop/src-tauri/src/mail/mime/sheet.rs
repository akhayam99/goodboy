use super::look::takes_effect;
use super::shade::is_picture;
use std::collections::HashMap;
use std::rc::Rc;

const MAX_RULES: usize = 1_000;
pub(super) const MAX_WORK: usize = 4_000_000;
const BYTES_IN_STEP: usize = 64;
const MAX_REMEMBERED: usize = 4_096;
const MAX_CLASSES: usize = 64;
const MAX_DECLARATIONS: usize = 64;
const MAX_NESTING: usize = 2;
const NARROW_PX: u32 = 800;
const PASSING_STATES: [&str; 5] = [":hover", ":active", ":focus", ":visited", "::"];
const WATCHED: [&str; 24] = [
    "display",
    "visibility",
    "opacity",
    "font",
    "font-size",
    "color",
    "-webkit-text-fill-color",
    "background",
    "background-color",
    "background-image",
    "overflow",
    "height",
    "max-height",
    "width",
    "max-width",
    "text-indent",
    "left",
    "right",
    "top",
    "margin-left",
    "margin-top",
    "clip",
    "clip-path",
    "transform",
];

#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct Declaration {
    pub name: String,
    pub value: String,
    pub is_important: bool,
}

#[derive(Default)]
pub(super) struct Declarations {
    pub kept: Vec<Declaration>,
    pub is_unsure: bool,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Reach {
    Always,
    Perhaps,
    Never,
}

struct Rule {
    tag: Option<String>,
    id: Option<String>,
    classes: Vec<String>,
    declarations: Vec<Rc<Declaration>>,
    is_sure: bool,
    steps: usize,
}

#[derive(Default)]
pub(super) struct Sheet {
    rules: Vec<Rule>,
    by_key: HashMap<String, Vec<usize>>,
    remembered: HashMap<String, Rc<Found>>,
    pub work: usize,
    pub is_unsure: bool,
}

#[derive(Default)]
pub(super) struct Layers {
    pub plain: Vec<Rc<Declaration>>,
    pub important: Vec<Rc<Declaration>>,
}

#[derive(Default)]
pub(super) struct Found {
    pub sure: Layers,
    pub every: Layers,
    steps: usize,
}

fn steps_of(text: &str) -> usize {
    1 + text.len() / BYTES_IN_STEP
}

fn declaration_steps(declarations: &[Rc<Declaration>]) -> usize {
    declarations
        .iter()
        .map(|declaration| steps_of(&declaration.value))
        .sum()
}

fn settled(rules: &[&Rule], is_important: bool) -> Vec<Rc<Declaration>> {
    let mut seen: Vec<(&str, bool)> = Vec::new();
    let mut kept = Vec::new();
    let last_first = rules
        .iter()
        .rev()
        .flat_map(|rule| rule.declarations.iter().rev())
        .filter(|declaration| declaration.is_important == is_important);
    for declaration in last_first {
        let name = declaration.name.as_str();
        let known = seen.iter().position(|(seen, _)| *seen == name);
        if known.is_some_and(|index| seen[index].1) {
            continue;
        }
        let is_final = takes_effect(declaration);
        match known {
            Some(_) if !is_final => continue,
            Some(index) => seen[index].1 = true,
            None => seen.push((name, is_final)),
        }
        kept.push(Rc::clone(declaration));
    }
    kept.reverse();
    kept
}

impl Layers {
    fn of(rules: &[&Rule]) -> Self {
        Self {
            plain: settled(rules, false),
            important: settled(rules, true),
        }
    }

    fn steps(&self) -> usize {
        declaration_steps(&self.plain) + declaration_steps(&self.important)
    }
}

impl Found {
    fn of(sure: Layers, every: Layers) -> Self {
        Self {
            steps: sure.steps() + every.steps(),
            sure,
            every,
        }
    }
}

fn without_comments(css: &str) -> String {
    let mut kept = String::with_capacity(css.len());
    let mut rest = css;
    while let Some((before, after)) = rest.split_once("/*") {
        kept.push_str(before);
        rest = after.split_once("*/").map_or("", |(_, after)| after);
    }
    kept.push_str(rest);
    kept
}

fn tidy(value: &str) -> String {
    let mut depth = 0_usize;
    let mut kept = String::with_capacity(value.len());
    for character in value.trim().chars() {
        match character {
            '(' => depth += 1,
            ')' => depth = depth.saturating_sub(1),
            _ => {}
        }
        if !character.is_whitespace() {
            kept.push(character.to_ascii_lowercase());
            continue;
        }
        let is_wanted = depth == 0 || kept.ends_with(|last: char| last.is_ascii_digit());
        if is_wanted && !kept.ends_with(' ') {
            kept.push(' ');
        }
    }
    kept
}

pub(super) fn declarations_of(style: &str) -> Declarations {
    let mut found = Declarations::default();
    for piece in without_comments(style).split(';') {
        let Some((name, value)) = piece.split_once(':') else {
            continue;
        };
        let name = name.trim().to_ascii_lowercase();
        let is_watched = WATCHED.contains(&name.as_str());
        found.is_unsure |= name.contains('\\') || (is_watched && value.contains('\\'));
        if !is_watched {
            continue;
        }
        if found.kept.len() >= MAX_DECLARATIONS {
            found.is_unsure = true;
            return found;
        }
        let value = tidy(value);
        let (value, is_important) = match value.split_once('!') {
            Some((value, _)) => (value.trim_end().to_string(), true),
            None => (value, false),
        };
        let value = match name.starts_with("background") && is_picture(&value) {
            true => "url()".to_string(),
            false => value,
        };
        found.kept.push(Declaration {
            name,
            value,
            is_important,
        });
    }
    found
}

fn widest_of(query: &str) -> Option<u32> {
    let (_, after) = query
        .split_once("max-width:")
        .or_else(|| query.split_once("max-device-width:"))?;
    let digits: String = after.chars().take_while(char::is_ascii_digit).collect();
    let is_px = after[digits.len()..].starts_with("px");
    digits.parse().ok().filter(|_| is_px)
}

fn reach_of(at_rule: &str) -> Reach {
    let query: String = at_rule
        .chars()
        .filter(|character| !character.is_whitespace())
        .collect::<String>()
        .to_ascii_lowercase();
    if query.starts_with("@supports") || query.starts_with("@layer") {
        return Reach::Perhaps;
    }
    let Some(query) = query.strip_prefix("@media") else {
        return Reach::Never;
    };
    let is_alone = !query.contains(',') && !query.contains("not");
    let is_narrow = widest_of(query).is_some_and(|width| width < NARROW_PX);
    let is_dark = query.contains("prefers-color-scheme:dark");
    if is_alone && (query == "print" || is_narrow || is_dark) {
        return Reach::Never;
    }
    match matches!(query, "" | "all" | "screen" | "onlyscreen") {
        true => Reach::Always,
        false => Reach::Perhaps,
    }
}

fn block_end(css: &str) -> usize {
    let mut depth = 1_usize;
    for (index, byte) in css.bytes().enumerate() {
        match byte {
            b'{' => depth += 1,
            b'}' => depth -= 1,
            _ => {}
        }
        if depth == 0 {
            return index;
        }
    }
    css.len()
}

impl Rule {
    fn of(selector: &str, declarations: &[Rc<Declaration>], reach: Reach) -> Option<Self> {
        let selector = selector.trim();
        if PASSING_STATES.iter().any(|state| selector.contains(state)) {
            return None;
        }
        let selector = selector.strip_suffix(":link").unwrap_or(selector);
        let last = selector
            .rsplit(|character: char| {
                character.is_whitespace() || matches!(character, '>' | '+' | '~')
            })
            .next()
            .unwrap_or_default();
        let plain = last.split(['[', ':']).next().unwrap_or_default();
        let head = plain.find(['.', '#']).unwrap_or(plain.len());
        let tag = plain[..head].to_ascii_lowercase();
        let mut rule = Self {
            tag: Some(tag).filter(|tag| !tag.is_empty() && tag != "*"),
            id: None,
            classes: Vec::new(),
            declarations: declarations.to_vec(),
            is_sure: reach == Reach::Always && plain.len() == selector.len(),
            steps: 0,
        };
        let mut rest = &plain[head..];
        while !rest.is_empty() {
            let end = rest[1..]
                .find(['.', '#'])
                .map_or(rest.len(), |index| index + 1);
            let name = rest[1..end].to_string();
            match rest.starts_with('#') {
                true => rule.id = Some(name),
                false => rule.classes.push(name),
            }
            rest = &rest[end..];
        }
        let class_steps: usize = rule.classes.iter().map(|class| steps_of(class)).sum();
        rule.steps = 1 + class_steps + declaration_steps(declarations);
        Some(rule)
    }

    fn key(&self) -> String {
        if let Some(id) = &self.id {
            return format!("#{id}");
        }
        if let Some(class) = self.classes.first() {
            return format!(".{class}");
        }
        self.tag.clone().unwrap_or_else(|| "*".to_string())
    }

    fn weight(&self) -> (bool, usize, bool) {
        (self.id.is_some(), self.classes.len(), self.tag.is_some())
    }

    fn fits(&self, tag: &str, classes: &[&str]) -> bool {
        self.tag.as_deref().is_none_or(|wanted| wanted == tag)
            && self
                .classes
                .iter()
                .all(|wanted| classes.binary_search(&wanted.as_str()).is_ok())
    }
}

impl Sheet {
    pub(super) fn of(css: &str) -> Self {
        let mut sheet = Self::default();
        let css = without_comments(css)
            .replace("<!--", " ")
            .replace("-->", " ");
        sheet.read(&css, Reach::Always, 0);
        for (index, rule) in sheet.rules.iter().enumerate() {
            sheet.by_key.entry(rule.key()).or_default().push(index);
        }
        sheet
    }

    fn read(&mut self, css: &str, reach: Reach, depth: usize) {
        let mut rest = css;
        while let Some(open) = rest.find('{') {
            let head = &rest[..open];
            let head = head.rsplit([';', '}']).next().unwrap_or_default().trim();
            let body = &rest[open + 1..];
            let end = block_end(body);
            let inside = &body[..end];
            rest = body.get(end + 1..).unwrap_or_default();
            if !head.starts_with('@') {
                self.keep(head, inside, reach);
                continue;
            }
            let inner = match (reach_of(head), reach) {
                (Reach::Never, _) => continue,
                (Reach::Always, Reach::Always) => Reach::Always,
                _ => Reach::Perhaps,
            };
            if depth >= MAX_NESTING {
                self.is_unsure = true;
                return;
            }
            self.read(inside, inner, depth + 1);
        }
    }

    fn keep(&mut self, selectors: &str, inside: &str, reach: Reach) {
        let Declarations { kept, is_unsure } = declarations_of(inside);
        self.is_unsure |= is_unsure;
        if kept.is_empty() {
            return;
        }
        let kept: Vec<Rc<Declaration>> = kept.into_iter().map(Rc::new).collect();
        for selector in selectors.split(',') {
            if self.rules.len() >= MAX_RULES || selector.contains('\\') {
                self.is_unsure = true;
                return;
            }
            self.rules.extend(Rule::of(selector, &kept, reach));
        }
    }

    fn can_spend(&mut self, steps: usize) -> bool {
        self.work += steps;
        self.is_unsure |= self.work > MAX_WORK;
        !self.is_unsure
    }

    pub(super) fn found_for(&mut self, tag: &str, id: &str, classes: &str) -> Rc<Found> {
        if self.rules.is_empty() || self.is_unsure {
            return Rc::default();
        }
        let mut classes: Vec<&str> = classes.split_ascii_whitespace().take(MAX_CLASSES).collect();
        classes.sort_unstable();
        classes.dedup();
        let key = format!("{tag} {}\n{id}", classes.join(" "));
        let found = match self.remembered.get(&key) {
            Some(found) => Rc::clone(found),
            None => {
                let found = Rc::new(self.matched(tag, id, &classes));
                if self.remembered.len() < MAX_REMEMBERED {
                    self.remembered.insert(key, Rc::clone(&found));
                }
                found
            }
        };
        match self.can_spend(1 + found.steps) {
            true => found,
            false => Rc::default(),
        }
    }

    fn matched(&mut self, tag: &str, id: &str, classes: &[&str]) -> Found {
        let keys = [format!("#{id}"), tag.to_string(), "*".to_string()]
            .into_iter()
            .chain(classes.iter().map(|class| format!(".{class}")));
        let mut indexes: Vec<usize> = keys
            .filter_map(|key| self.by_key.get(&key))
            .flatten()
            .copied()
            .collect();
        indexes.sort_unstable();
        indexes.dedup();
        let steps = indexes.iter().map(|index| self.rules[*index].steps).sum();
        if !self.can_spend(steps) {
            return Found::default();
        }
        indexes.retain(|index| self.rules[*index].fits(tag, classes));
        indexes.sort_by_key(|index| self.rules[*index].weight());
        let rules: Vec<&Rule> = indexes.iter().map(|index| &self.rules[*index]).collect();
        let sure: Vec<&Rule> = rules.iter().copied().filter(|rule| rule.is_sure).collect();
        Found::of(Layers::of(&sure), Layers::of(&rules))
    }
}
