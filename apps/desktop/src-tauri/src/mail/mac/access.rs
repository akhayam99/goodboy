use super::bridge::MacAccess;

const REFUSED: i32 = -1743;
const UNASKED: i32 = -1744;

pub(crate) fn access_of(status: Option<i32>) -> MacAccess {
    match status {
        Some(0) => MacAccess::Ready,
        Some(REFUSED) => MacAccess::Denied,
        Some(UNASKED) => MacAccess::Unasked,
        Some(_) => MacAccess::Closed,
        None => MacAccess::Unsupported,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn each_answer_of_macos_has_one_meaning() {
        for (status, access) in [
            (Some(0), MacAccess::Ready),
            (Some(-1743), MacAccess::Denied),
            (Some(-1744), MacAccess::Unasked),
            (Some(-600), MacAccess::Closed),
            (None, MacAccess::Unsupported),
        ] {
            assert_eq!(access_of(status), access);
        }
    }
}
