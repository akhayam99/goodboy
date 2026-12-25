use super::grammar::{
    decimals_as_number, digit_words, joined, noun, Date, Form, Gender, Grammar, Money, Said, Time,
    Words, MILLION, THOUSAND,
};
use super::place::Place;

const N: Gender = Gender::Neuter;
const BELOW_TWENTY: [&str; 20] = [
    "zero",
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
    "eleven",
    "twelve",
    "thirteen",
    "fourteen",
    "fifteen",
    "sixteen",
    "seventeen",
    "eighteen",
    "nineteen",
];
const TENS: [&str; 10] = [
    "", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety",
];
const IRREGULAR: [(&str, &str); 7] = [
    ("one", "first"),
    ("two", "second"),
    ("three", "third"),
    ("five", "fifth"),
    ("eight", "eighth"),
    ("nine", "ninth"),
    ("twelve", "twelfth"),
];
const SHORT_MONTHS: [&str; 12] = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

static WORDS: Words = Words {
    dot: "dot",
    point: "point",
    comma: "point",
    minus: "minus",
    plus: "plus",
    about: "about",
    and: "and",
    number: "number",
    version: "version",
    percent: "percent",
    of: "of",
    by: "by",
    slash: "slash",
    range_start: "",
    range: "to",
    range_hours: "to",
    from: &["from"],
    between: &["between"],
    on_day: &["on", "since", "until", "by"],
    each: ["per second", "per minute", "per hour"],
    api: "A P I",
    months: [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
    ],
    letters: [
        "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R",
        "S", "T", "U", "V", "W", "X", "Y", "Z",
    ],
    units: [
        noun("millisecond", "milliseconds", N),
        noun("second", "seconds", N),
        noun("minute", "minutes", N),
        noun("hour", "hours", N),
        noun("day", "days", N),
        noun("kilobyte", "kilobytes", N),
        noun("megabyte", "megabytes", N),
        noun("gigabyte", "gigabytes", N),
        noun("terabyte", "terabytes", N),
        noun("pixel", "pixels", N),
        noun("time", "times", N),
        noun("degree", "degrees", N),
        noun("byte", "bytes", N),
    ],
    dollars: Money {
        whole: noun("dollar", "dollars", N),
        part: noun("cent", "cents", N),
    },
    euros: Money {
        whole: noun("euro", "euros", N),
        part: noun("cent", "cents", N),
    },
    pounds: Money {
        whole: noun("pound", "pounds", N),
        part: noun("penny", "pence", N),
    },
};

pub struct English;

fn below_hundred(number: u64) -> String {
    let (tens, units) = ((number / 10) as usize, (number % 10) as usize);
    if number < 20 {
        return BELOW_TWENTY[number as usize].to_string();
    }
    match units {
        0 => TENS[tens].to_string(),
        _ => format!("{}-{}", TENS[tens], BELOW_TWENTY[units]),
    }
}

fn below_thousand(number: u64) -> String {
    let hundreds = match number / 100 {
        0 => return below_hundred(number),
        count => format!("{} hundred", BELOW_TWENTY[count as usize]),
    };
    match number % 100 {
        0 => hundreds,
        rest => format!("{hundreds} {}", below_hundred(rest)),
    }
}

fn whole(number: u64) -> String {
    if number < THOUSAND {
        return below_thousand(number);
    }
    let scaled = |count: u64, name: &str| match count {
        0 => String::new(),
        _ => format!("{} {name}", below_thousand(count)),
    };
    let rest = match number % THOUSAND {
        0 => String::new(),
        rest => below_thousand(rest),
    };
    joined(&[
        &scaled(number / MILLION, "million"),
        &scaled(number % MILLION / THOUSAND, "thousand"),
        &rest,
    ])
}

fn nth(number: u64) -> String {
    let words = whole(number);
    let at = words.rfind([' ', '-']).map_or(0, |at| at + 1);
    let (head, last) = words.split_at(at);
    if let Some((_, irregular)) = IRREGULAR.iter().find(|(word, _)| *word == last) {
        return format!("{head}{irregular}");
    }
    match last.strip_suffix('y') {
        Some(stem) => format!("{head}{stem}ieth"),
        None => format!("{head}{last}th"),
    }
}

fn is_month(word: &str) -> bool {
    WORDS.months.contains(&word) || SHORT_MONTHS.contains(&word)
}

impl Grammar for English {
    fn words(&self) -> &'static Words {
        &WORDS
    }

    fn alone(&self) -> Form {
        Form::alone("one")
    }

    fn cardinal(&self, number: u64, _form: Form) -> String {
        whole(number)
    }

    fn ordinal(&self, number: u64, _gender: Gender, _place: &Place) -> String {
        nth(number)
    }

    fn ordinal_ending(&self, ending: &str) -> Option<Gender> {
        ["st", "nd", "rd", "th"].contains(&ending).then_some(N)
    }

    fn form_of(&self, _noun: &str, gender: Gender, _place: &Place) -> Form {
        Form::with(gender, "one")
    }

    fn form(&self, _place: &Place) -> Form {
        self.alone()
    }

    fn time(&self, time: Time, place: &Place) -> Said {
        let named = match place.after_word(1) {
            "am" => Some("A M"),
            "pm" => Some("P M"),
            _ => None,
        };
        let half = match (named, time.hour) {
            (Some(half), _) => half,
            (None, 0) => "A M",
            (None, 13..) => "P M",
            _ => "",
        };
        let hour = whole(match time.hour {
            0 => 12,
            13.. => time.hour - 12,
            hour => hour,
        });
        let minute = match (time.minute, half) {
            (0, "") => "o'clock".to_string(),
            (0, _) => String::new(),
            (minute @ 1..=9, _) => format!("oh {}", whole(minute)),
            (minute, _) => whole(minute),
        };
        let second = time.second.map_or(String::new(), |second| {
            let name = match second {
                1 => "second",
                _ => "seconds",
            };
            format!("and {} {name}", whole(second))
        });
        let used = match named {
            Some(_) => 2,
            None => 1,
        };
        Said::through(joined(&[&hour, &minute, half, &second]), used)
    }

    fn date(&self, date: Date, place: &Place) -> String {
        let month = WORDS.months[date.month - 1];
        let day = match place.before_word() {
            "the" => format!("{} of {month}", nth(date.day)),
            _ => format!("{month} {}", nth(date.day)),
        };
        match date.year {
            Some(year) => format!("{day}, {}", self.year(year)),
            None => day,
        }
    }

    fn named_day(&self, day: u64, place: &Place) -> Option<Said> {
        let is_after_month = place.before().is_some_and(|piece| is_month(&piece.core));
        if is_after_month {
            return Some(Said::one(nth(day)));
        }
        let month = place
            .after(1)
            .map(|piece| piece.core.as_str())
            .filter(|word| is_month(word))?;
        Some(match place.before_word() {
            "the" => Said::one(format!("{} of", nth(day))),
            _ => Said::through(format!("{month} {}", nth(day)), 2),
        })
    }

    fn thousands_mark(&self) -> char {
        ','
    }

    fn is_month_first(&self) -> bool {
        true
    }

    fn decimals(&self, digits: &str, is_name: bool) -> String {
        match is_name {
            true => decimals_as_number(self, digits),
            false => digit_words(self, digits),
        }
    }

    fn year(&self, year: u64) -> String {
        let (century, rest) = (year / 100, year % 100);
        let is_plain = !(11..=20).contains(&century) || (century == 20 && rest < 10);
        if is_plain {
            return whole(year);
        }
        match rest {
            0 => format!("{} hundred", whole(century)),
            1..=9 => format!("{} oh {}", whole(century), whole(rest)),
            _ => format!("{} {}", whole(century), whole(rest)),
        }
    }
}
