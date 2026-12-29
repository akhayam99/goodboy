use std::collections::HashSet;
use std::ffi::{c_char, c_void, CStr};
use std::mem::size_of;
use std::ptr;
use std::sync::Mutex;

use objc2::msg_send;
use objc2::rc::{autoreleasepool, Retained};
use objc2::runtime::AnyObject;

use super::process_owner::{Owner, OwnerMemo, OwnerSource, SystemOwners};

pub(super) const fn code(tag: &[u8; 4]) -> u32 {
    u32::from_be_bytes(*tag)
}

pub(super) const SYSTEM_OBJECT: u32 = 1;
pub(super) const SCOPE_GLOBAL: u32 = code(b"glob");
const ELEMENT_MAIN: u32 = 0;
const PROCESS_OBJECT_LIST: u32 = code(b"prs#");
const PROCESS_PID: u32 = code(b"ppid");
const PROCESS_BUNDLE_ID: u32 = code(b"pbid");
const PROCESS_RUNNING_INPUT: u32 = code(b"piri");
const PROCESS_RUNNING_OUTPUT: u32 = code(b"piro");

#[repr(C)]
struct PropertyAddress {
    selector: u32,
    scope: u32,
    element: u32,
}

#[link(name = "CoreAudio", kind = "framework")]
extern "C" {
    fn AudioObjectGetPropertyDataSize(
        object: u32,
        address: *const PropertyAddress,
        qualifier_size: u32,
        qualifier: *const c_void,
        size: *mut u32,
    ) -> i32;
    fn AudioObjectGetPropertyData(
        object: u32,
        address: *const PropertyAddress,
        qualifier_size: u32,
        qualifier: *const c_void,
        size: *mut u32,
        data: *mut c_void,
    ) -> i32;
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Running {
    Yes,
    No,
    Unknown,
}

impl Running {
    fn of(value: Option<bool>) -> Self {
        match value {
            Some(true) => Running::Yes,
            Some(false) => Running::No,
            None => Running::Unknown,
        }
    }

    pub(crate) fn is_yes(self) -> bool {
        self == Running::Yes
    }

    pub(crate) fn label(self) -> &'static str {
        match self {
            Running::Yes => "yes",
            Running::No => "no",
            Running::Unknown => "?",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct AudioProcess {
    pub(crate) pid: i32,
    pub(crate) bundle_id: Option<String>,
    pub(crate) owner_bundle_id: Option<String>,
    pub(crate) is_ours: bool,
    pub(crate) input: Running,
    pub(crate) output: Running,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum Reading {
    Unknown,
    Known(Vec<AudioProcess>),
}

pub(crate) trait ProcessSource {
    fn process_objects(&self) -> Option<Vec<u32>>;

    fn pid(&self, object: u32) -> Option<i32>;

    fn bundle_id(&self, object: u32) -> Option<String>;

    fn is_running_input(&self, object: u32) -> Option<bool>;

    fn is_running_output(&self, object: u32) -> Option<bool>;
}

pub(crate) fn read_processes(
    source: &dyn ProcessSource,
    owners: &dyn OwnerSource,
    memo: &mut OwnerMemo,
    own_pid: i32,
    is_known: &dyn Fn(&str) -> bool,
) -> Reading {
    let is_kept = |owner: &Owner| {
        owner.pid == Some(own_pid) || owner.bundle_id.as_deref().is_some_and(is_known)
    };
    let Some(objects) = source.process_objects() else {
        return Reading::Unknown;
    };
    let mut live = HashSet::new();
    let processes = objects
        .into_iter()
        .filter_map(|object| {
            let pid = source.pid(object)?;
            if pid == own_pid {
                return None;
            }
            live.insert(pid);
            let bundle_id = source.bundle_id(object).filter(|id| !id.is_empty());
            let input = Running::of(source.is_running_input(object));
            let output = Running::of(source.is_running_output(object));
            let owner = memo.owner_of(
                owners,
                pid,
                bundle_id.as_deref(),
                input.is_yes() || output.is_yes(),
                &is_kept,
            );
            let is_ours = owner
                .as_ref()
                .is_some_and(|owner| owner.pid == Some(own_pid));
            Some(AudioProcess {
                pid,
                bundle_id,
                owner_bundle_id: owner.and_then(|owner| owner.bundle_id),
                is_ours,
                input,
                output,
            })
        })
        .collect();
    memo.keep_only(&live);
    Reading::Known(processes)
}

pub(crate) struct CoreAudioSource;

fn address(selector: u32) -> PropertyAddress {
    PropertyAddress {
        selector,
        scope: SCOPE_GLOBAL,
        element: ELEMENT_MAIN,
    }
}

fn read_value<T>(object: u32, selector: u32, initial: T) -> Option<T> {
    read_scoped(object, selector, SCOPE_GLOBAL, initial)
}

pub(super) fn read_scoped<T>(object: u32, selector: u32, scope: u32, initial: T) -> Option<T> {
    let address = PropertyAddress {
        scope,
        ..address(selector)
    };
    let mut value = initial;
    let mut size = size_of::<T>() as u32;
    let status = unsafe {
        AudioObjectGetPropertyData(
            object,
            &address,
            0,
            ptr::null(),
            &mut size,
            ptr::from_mut(&mut value).cast::<c_void>(),
        )
    };
    (status == 0).then_some(value)
}

fn read_flag(object: u32, selector: u32) -> Option<bool> {
    read_value(object, selector, 0_u32).map(|value| value != 0)
}

fn read_text(object: u32, selector: u32) -> Option<String> {
    autoreleasepool(|_| {
        let raw: *mut AnyObject = read_value(object, selector, ptr::null_mut())?;
        let string = unsafe { Retained::from_raw(raw) }?;
        let utf8: *const c_char = unsafe { msg_send![&*string, UTF8String] };
        if utf8.is_null() {
            return None;
        }
        Some(
            unsafe { CStr::from_ptr(utf8) }
                .to_string_lossy()
                .into_owned(),
        )
    })
}

impl ProcessSource for CoreAudioSource {
    fn process_objects(&self) -> Option<Vec<u32>> {
        let address = address(PROCESS_OBJECT_LIST);
        let mut size = 0_u32;
        let status = unsafe {
            AudioObjectGetPropertyDataSize(SYSTEM_OBJECT, &address, 0, ptr::null(), &mut size)
        };
        if status != 0 {
            return None;
        }
        let mut objects = vec![0_u32; size as usize / size_of::<u32>()];
        let status = unsafe {
            AudioObjectGetPropertyData(
                SYSTEM_OBJECT,
                &address,
                0,
                ptr::null(),
                &mut size,
                objects.as_mut_ptr().cast::<c_void>(),
            )
        };
        if status != 0 {
            return None;
        }
        objects.truncate(size as usize / size_of::<u32>());
        Some(objects)
    }

    fn pid(&self, object: u32) -> Option<i32> {
        read_value(object, PROCESS_PID, 0_i32)
    }

    fn bundle_id(&self, object: u32) -> Option<String> {
        read_text(object, PROCESS_BUNDLE_ID)
    }

    fn is_running_input(&self, object: u32) -> Option<bool> {
        read_flag(object, PROCESS_RUNNING_INPUT)
    }

    fn is_running_output(&self, object: u32) -> Option<bool> {
        read_flag(object, PROCESS_RUNNING_OUTPUT)
    }
}

static OWNERS: Mutex<Option<OwnerMemo>> = Mutex::new(None);

pub(crate) fn read_now(is_known: &dyn Fn(&str) -> bool) -> Reading {
    let mut memo = OWNERS
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    read_processes(
        &CoreAudioSource,
        &SystemOwners,
        memo.get_or_insert_with(OwnerMemo::default),
        std::process::id() as i32,
        is_known,
    )
}

#[cfg(test)]
mod tests {
    use std::collections::HashMap;

    use super::*;

    #[derive(Default)]
    struct FakeSource {
        objects: Option<Vec<u32>>,
        pids: HashMap<u32, i32>,
        bundles: HashMap<u32, String>,
        inputs: HashMap<u32, bool>,
        outputs: HashMap<u32, bool>,
    }

    impl ProcessSource for FakeSource {
        fn process_objects(&self) -> Option<Vec<u32>> {
            self.objects.clone()
        }

        fn pid(&self, object: u32) -> Option<i32> {
            self.pids.get(&object).copied()
        }

        fn bundle_id(&self, object: u32) -> Option<String> {
            self.bundles.get(&object).cloned()
        }

        fn is_running_input(&self, object: u32) -> Option<bool> {
            self.inputs.get(&object).copied()
        }

        fn is_running_output(&self, object: u32) -> Option<bool> {
            self.outputs.get(&object).copied()
        }
    }

    #[derive(Default)]
    struct FakeOwners {
        owners: HashMap<i32, i32>,
        bundles: HashMap<i32, String>,
    }

    impl OwnerSource for FakeOwners {
        fn owner_pid(&self, pid: i32) -> Option<i32> {
            self.owners.get(&pid).copied()
        }

        fn bundle_id_of(&self, pid: i32) -> Option<String> {
            self.bundles.get(&pid).cloned()
        }
    }

    fn read(source: &FakeSource, own_pid: i32) -> Reading {
        read_processes(
            source,
            &FakeOwners::default(),
            &mut OwnerMemo::default(),
            own_pid,
            &is_known,
        )
    }

    fn is_known(bundle_id: &str) -> bool {
        bundle_id == "com.acme.browser"
    }

    fn call_source() -> FakeSource {
        FakeSource {
            objects: Some(vec![10, 11]),
            pids: HashMap::from([(10, 4101), (11, 4102)]),
            bundles: HashMap::from([
                (10, "com.acme.callapp".to_string()),
                (11, "com.acme.player".to_string()),
            ]),
            inputs: HashMap::from([(10, true), (11, false)]),
            outputs: HashMap::from([(10, true), (11, true)]),
        }
    }

    #[test]
    fn it_parses_every_process_with_its_flags() {
        let reading = read(&call_source(), 1);
        assert_eq!(
            reading,
            Reading::Known(vec![
                AudioProcess {
                    pid: 4101,
                    bundle_id: Some("com.acme.callapp".to_string()),
                    owner_bundle_id: None,
                    is_ours: false,
                    input: Running::Yes,
                    output: Running::Yes,
                },
                AudioProcess {
                    pid: 4102,
                    bundle_id: Some("com.acme.player".to_string()),
                    owner_bundle_id: None,
                    is_ours: false,
                    input: Running::No,
                    output: Running::Yes,
                },
            ])
        );
    }

    #[test]
    fn it_skips_its_own_process() {
        let Reading::Known(processes) = read(&call_source(), 4101) else {
            panic!("expected a known reading");
        };
        assert_eq!(processes.len(), 1);
        assert_eq!(processes[0].pid, 4102);
    }

    #[test]
    fn it_keeps_a_process_with_no_bundle_id() {
        let mut source = call_source();
        source.bundles.remove(&10);
        source.bundles.insert(11, String::new());
        let Reading::Known(processes) = read(&source, 1) else {
            panic!("expected a known reading");
        };
        assert_eq!(processes[0].bundle_id, None);
        assert_eq!(processes[1].bundle_id, None);
        assert_eq!(processes[0].input, Running::Yes);
    }

    #[test]
    fn it_marks_a_flag_it_cannot_read_unknown() {
        let mut source = call_source();
        source.inputs.remove(&10);
        source.outputs.remove(&10);
        let Reading::Known(processes) = read(&source, 1) else {
            panic!("expected a known reading");
        };
        assert_eq!(processes[0].input, Running::Unknown);
        assert_eq!(processes[0].output, Running::Unknown);
        assert_eq!(processes[1].input, Running::No);
    }

    #[test]
    fn it_skips_a_process_whose_pid_it_cannot_read() {
        let mut source = call_source();
        source.pids.remove(&10);
        let Reading::Known(processes) = read(&source, 1) else {
            panic!("expected a known reading");
        };
        assert_eq!(processes.len(), 1);
        assert_eq!(processes[0].pid, 4102);
    }

    #[test]
    fn it_reads_unknown_when_the_list_cannot_be_read() {
        let source = FakeSource::default();
        assert_eq!(read(&source, 1), Reading::Unknown);
    }

    #[test]
    fn it_reads_an_empty_list_as_known_and_empty() {
        let source = FakeSource {
            objects: Some(Vec::new()),
            ..FakeSource::default()
        };
        assert_eq!(read(&source, 1), Reading::Known(Vec::new()));
    }

    #[test]
    fn it_names_every_owner_and_remembers_only_the_ones_it_knows() {
        let owners = FakeOwners {
            owners: HashMap::from([(4101, 4000), (4102, 4102)]),
            bundles: HashMap::from([
                (4000, "com.acme.browser".to_string()),
                (4102, "com.acme.player".to_string()),
            ]),
        };
        let mut memo = OwnerMemo::default();
        let Reading::Known(processes) =
            read_processes(&call_source(), &owners, &mut memo, 1, &is_known)
        else {
            panic!("expected a known reading");
        };
        assert_eq!(
            processes[0].owner_bundle_id.as_deref(),
            Some("com.acme.browser")
        );
        assert_eq!(
            processes[1].owner_bundle_id.as_deref(),
            Some("com.acme.player")
        );
        assert_eq!(memo.len(), 1);
    }

    #[test]
    fn it_marks_a_process_owned_by_this_app() {
        let owners = FakeOwners {
            owners: HashMap::from([(4101, 77)]),
            bundles: HashMap::new(),
        };
        let mut memo = OwnerMemo::default();
        let Reading::Known(processes) =
            read_processes(&call_source(), &owners, &mut memo, 77, &is_known)
        else {
            panic!("expected a known reading");
        };
        let ours: Vec<(i32, bool)> = processes
            .iter()
            .map(|process| (process.pid, process.is_ours))
            .collect();
        assert_eq!(ours, vec![(4101, true), (4102, false)]);
        assert_eq!(memo.len(), 1);
    }

    #[test]
    fn it_forgets_the_owner_of_a_process_that_left_the_list() {
        let owners = FakeOwners {
            owners: HashMap::from([(4101, 4000)]),
            bundles: HashMap::from([(4000, "com.acme.browser".to_string())]),
        };
        let mut memo = OwnerMemo::default();
        let mut source = call_source();
        read_processes(&source, &owners, &mut memo, 1, &is_known);
        assert_eq!(memo.len(), 1);
        source.objects = Some(vec![11]);
        read_processes(&source, &owners, &mut memo, 1, &is_known);
        assert_eq!(memo.len(), 0);
    }

    #[test]
    fn it_labels_each_flag() {
        assert_eq!(Running::Yes.label(), "yes");
        assert_eq!(Running::No.label(), "no");
        assert_eq!(Running::Unknown.label(), "?");
        assert!(Running::Yes.is_yes());
        assert!(!Running::Unknown.is_yes());
    }

    #[test]
    fn it_reads_this_mac_without_panicking() {
        match read_now(&is_known) {
            Reading::Unknown => {}
            Reading::Known(processes) => {
                let own = std::process::id() as i32;
                assert!(processes.iter().all(|process| process.pid != own));
            }
        }
    }
}
