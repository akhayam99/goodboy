use std::collections::{HashMap, HashSet};
use std::ffi::{c_char, c_void, CStr};
use std::sync::OnceLock;

use objc2::msg_send;
use objc2::rc::{autoreleasepool, Retained};
use objc2::runtime::{AnyClass, AnyObject};

type ResponsibleFn = unsafe extern "C" fn(libc::pid_t) -> libc::pid_t;

pub(crate) trait OwnerSource {
    fn owner_pid(&self, pid: i32) -> Option<i32>;

    fn bundle_id_of(&self, pid: i32) -> Option<String>;
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Owner {
    pub(crate) pid: Option<i32>,
    pub(crate) bundle_id: Option<String>,
}

#[derive(Debug, Clone)]
struct Remembered {
    process_bundle_id: Option<String>,
    owner: Owner,
}

#[derive(Debug, Default)]
pub(crate) struct OwnerMemo {
    by_pid: HashMap<i32, Remembered>,
}

impl OwnerMemo {
    pub(crate) fn owner_of(
        &mut self,
        owners: &dyn OwnerSource,
        pid: i32,
        process_bundle_id: Option<&str>,
        is_audio_on: bool,
        is_kept: &dyn Fn(&Owner) -> bool,
    ) -> Option<Owner> {
        let is_same_process = self
            .by_pid
            .get(&pid)
            .is_some_and(|kept| kept.process_bundle_id.as_deref() == process_bundle_id);
        if !is_same_process {
            self.by_pid.remove(&pid);
        }
        if let Some(kept) = self.by_pid.get(&pid) {
            return Some(kept.owner.clone());
        }
        if !is_audio_on {
            return None;
        }
        let owner_pid = owners.owner_pid(pid).filter(|owner| *owner > 0);
        let owner = Owner {
            pid: owner_pid,
            bundle_id: owner_pid
                .and_then(|owner| owners.bundle_id_of(owner))
                .filter(|id| !id.is_empty()),
        };
        if is_kept(&owner) {
            self.by_pid.insert(
                pid,
                Remembered {
                    process_bundle_id: process_bundle_id.map(str::to_string),
                    owner: owner.clone(),
                },
            );
        }
        Some(owner)
    }

    pub(crate) fn keep_only(&mut self, live: &HashSet<i32>) {
        self.by_pid.retain(|pid, _| live.contains(pid));
    }

    #[cfg(test)]
    pub(crate) fn len(&self) -> usize {
        self.by_pid.len()
    }
}

pub(crate) struct SystemOwners;

fn responsible_fn() -> Option<ResponsibleFn> {
    static FOUND: OnceLock<Option<ResponsibleFn>> = OnceLock::new();
    *FOUND.get_or_init(|| {
        let symbol = unsafe {
            libc::dlsym(
                libc::RTLD_DEFAULT,
                c"responsibility_get_pid_responsible_for_pid".as_ptr(),
            )
        };
        if symbol.is_null() {
            return None;
        }
        Some(unsafe { std::mem::transmute::<*mut c_void, ResponsibleFn>(symbol) })
    })
}

pub(crate) fn running_app(pid: i32) -> Option<Retained<AnyObject>> {
    let class = AnyClass::get(c"NSRunningApplication")?;
    unsafe { msg_send![class, runningApplicationWithProcessIdentifier: pid] }
}

pub(crate) fn text_of(string: Option<Retained<AnyObject>>) -> Option<String> {
    let string = string?;
    let utf8: *const c_char = unsafe { msg_send![&*string, UTF8String] };
    if utf8.is_null() {
        return None;
    }
    Some(
        unsafe { CStr::from_ptr(utf8) }
            .to_string_lossy()
            .into_owned(),
    )
}

impl OwnerSource for SystemOwners {
    fn owner_pid(&self, pid: i32) -> Option<i32> {
        let find = responsible_fn()?;
        let owner = unsafe { find(pid) };
        (owner > 0).then_some(owner)
    }

    fn bundle_id_of(&self, pid: i32) -> Option<String> {
        autoreleasepool(|_| {
            let app = running_app(pid)?;
            text_of(unsafe { msg_send![&*app, bundleIdentifier] })
        })
    }
}

#[cfg(test)]
mod tests {
    use std::cell::Cell;

    use super::*;

    struct FakeOwners {
        owners: HashMap<i32, i32>,
        bundles: HashMap<i32, String>,
        lookups: Cell<usize>,
    }

    impl FakeOwners {
        fn new(owners: &[(i32, i32)], bundles: &[(i32, &str)]) -> Self {
            FakeOwners {
                owners: owners.iter().copied().collect(),
                bundles: bundles
                    .iter()
                    .map(|(pid, id)| (*pid, (*id).to_string()))
                    .collect(),
                lookups: Cell::new(0),
            }
        }
    }

    impl OwnerSource for FakeOwners {
        fn owner_pid(&self, pid: i32) -> Option<i32> {
            self.lookups.set(self.lookups.get() + 1);
            self.owners.get(&pid).copied()
        }

        fn bundle_id_of(&self, pid: i32) -> Option<String> {
            self.bundles.get(&pid).cloned()
        }
    }

    const HELPER: Option<&str> = Some("com.acme.browser.helper");

    fn is_browser(owner: &Owner) -> bool {
        owner.bundle_id.as_deref() == Some("com.acme.browser")
    }

    #[test]
    fn it_names_the_app_that_owns_a_helper() {
        let owners = FakeOwners::new(&[(4101, 4000)], &[(4000, "com.acme.browser")]);
        let mut memo = OwnerMemo::default();
        assert_eq!(
            memo.owner_of(&owners, 4101, HELPER, true, &is_browser),
            Some(Owner {
                pid: Some(4000),
                bundle_id: Some("com.acme.browser".to_string()),
            })
        );
    }

    #[test]
    fn it_asks_once_for_a_process_it_already_knows() {
        let owners = FakeOwners::new(&[(4101, 4000)], &[(4000, "com.acme.browser")]);
        let mut memo = OwnerMemo::default();
        let first = memo.owner_of(&owners, 4101, HELPER, true, &is_browser);
        let second = memo.owner_of(&owners, 4101, HELPER, true, &is_browser);
        let third = memo.owner_of(&owners, 4101, HELPER, false, &is_browser);
        assert_eq!(first, second);
        assert_eq!(first, third);
        assert_eq!(owners.lookups.get(), 1);
    }

    #[test]
    fn it_does_not_ask_for_a_silent_process() {
        let owners = FakeOwners::new(&[(4101, 4000)], &[(4000, "com.acme.browser")]);
        let mut memo = OwnerMemo::default();
        assert_eq!(
            memo.owner_of(&owners, 4101, HELPER, false, &is_browser),
            None
        );
        assert_eq!(owners.lookups.get(), 0);
        assert_eq!(memo.len(), 0);
    }

    #[test]
    fn it_keeps_nothing_about_a_process_with_no_owner_to_find() {
        let owners = FakeOwners::new(&[], &[]);
        let mut memo = OwnerMemo::default();
        let unknown = Some(Owner {
            pid: None,
            bundle_id: None,
        });
        assert_eq!(
            memo.owner_of(&owners, 4101, HELPER, true, &is_browser),
            unknown
        );
        assert_eq!(
            memo.owner_of(&owners, 4101, HELPER, true, &is_browser),
            unknown
        );
        assert_eq!(owners.lookups.get(), 2);
        assert_eq!(memo.len(), 0);
    }

    #[test]
    fn it_forgets_a_process_that_went_away() {
        let owners = FakeOwners::new(&[(4101, 4000)], &[(4000, "com.acme.browser")]);
        let mut memo = OwnerMemo::default();
        memo.owner_of(&owners, 4101, HELPER, true, &is_browser);
        memo.keep_only(&HashSet::from([4102]));
        assert_eq!(memo.len(), 0);
        memo.owner_of(&owners, 4101, HELPER, true, &is_browser);
        assert_eq!(owners.lookups.get(), 2);
    }

    #[test]
    fn it_asks_again_when_a_process_id_comes_back_as_another_process() {
        let owners = FakeOwners::new(&[(4101, 4000)], &[(4000, "com.acme.browser")]);
        let mut memo = OwnerMemo::default();
        memo.owner_of(&owners, 4101, HELPER, true, &is_browser);
        memo.owner_of(&owners, 4101, Some("com.acme.player"), true, &is_browser);
        assert_eq!(owners.lookups.get(), 2);
        assert_eq!(memo.len(), 1);
    }

    #[test]
    fn it_keeps_nothing_about_an_app_it_does_not_know() {
        let owners = FakeOwners::new(&[(4101, 4000)], &[(4000, "com.acme.player")]);
        let mut memo = OwnerMemo::default();
        let named = memo.owner_of(&owners, 4101, HELPER, true, &is_browser);
        assert_eq!(
            named.and_then(|owner| owner.bundle_id).as_deref(),
            Some("com.acme.player")
        );
        assert_eq!(memo.len(), 0);
        memo.owner_of(&owners, 4101, HELPER, true, &is_browser);
        assert_eq!(owners.lookups.get(), 2);
    }

    #[test]
    fn it_reads_this_process_without_panicking() {
        let own = std::process::id() as i32;
        let owner = SystemOwners.owner_pid(own);
        assert!(owner.is_none_or(|pid| pid > 0));
        let _ = SystemOwners.bundle_id_of(own);
    }
}
