use std::collections::{HashMap, HashSet};
use std::io;
use std::os::windows::process::CommandExt;
use std::process::{Child, Command};
use std::sync::{Arc, Weak};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use windows_sys::Win32::System::Threading::{CREATE_NO_WINDOW, CREATE_SUSPENDED};

use super::{Ended, Road};
use crate::proc::job::Job;
use crate::proc::process_handle::{let_run, ProcessHandle, Reach};
use crate::proc::reap::{ReapReport, StoppedProcess};
use crate::proc::{toolhelp, visible_windows};

const END_BUDGET: Duration = Duration::from_secs(2);
const ROUND_PAUSE: Duration = Duration::from_millis(20);
const ADOPT_BUDGET: Duration = Duration::from_secs(2);
const CLOCK_TICK: Duration = Duration::from_millis(20);
const FROM_1601_TO_1970: Duration = Duration::from_secs(11_644_473_600);
const CONSOLE_HOST: &str = "conhost.exe";

#[derive(Debug, Clone)]
pub(crate) struct Tree {
    leader: u32,
    road: Road,
    job: Arc<Job>,
}

#[derive(Debug, Clone)]
pub(crate) struct Watch(Weak<Job>);

impl Watch {
    pub(crate) fn holds(&self, process: &ProcessHandle) -> bool {
        self.0.upgrade().is_some_and(|job| job.holds(process))
    }
}

fn not_started(cause: io::Error) -> io::Error {
    log::warn!("[proc] program_ended_outside_its_job reason={cause}");
    cause
}

fn held_in_a_job(leader: &ProcessHandle) -> io::Result<Job> {
    let job = Job::that_ends_with_us()?;
    job.take(leader)?;
    Ok(job)
}

pub(super) fn start(command: &mut Command) -> io::Result<(Child, Tree)> {
    start_in(command, held_in_a_job)
}

pub(super) fn start_in(
    command: &mut Command,
    hold: impl FnOnce(&ProcessHandle) -> io::Result<Job>,
) -> io::Result<(Child, Tree)> {
    crate::path_env::refuse_risky_batch_call(command)?;
    crate::path_env::refuse_too_long_a_line(command)?;
    command.creation_flags(CREATE_NO_WINDOW | CREATE_SUSPENDED);
    let mut child = command.spawn()?;
    let leader = child.id();
    let held = ProcessHandle::of(&child)
        .and_then(|process| hold(&process))
        .and_then(|job| let_run(leader).map(|()| job));
    let job = match held {
        Ok(job) => job,
        Err(error) => {
            crate::logging::note_kill_failure("a program outside its job", child.kill());
            let _ = child.wait();
            return Err(not_started(error));
        }
    };
    let tree = Tree {
        leader,
        road: Road::Run,
        job: Arc::new(job),
    };
    Ok((child, tree))
}

pub(crate) struct AdoptParams<'a> {
    pub(crate) leader: u32,
    pub(crate) process: &'a ProcessHandle,
    pub(crate) road: Road,
}

pub(crate) fn adopt(
    AdoptParams {
        leader,
        process,
        road,
    }: AdoptParams<'_>,
) -> io::Result<Tree> {
    let job = Job::that_ends_with_us().map_err(not_started)?;
    if let Err(error) = job.take(process) {
        if !process.has_ended() {
            return Err(not_started(error));
        }
    }
    let tree = Tree {
        leader,
        road,
        job: Arc::new(job),
    };
    tree.take_children_born_before_the_job(ProcessHandle::of(process)?);
    Ok(tree)
}

fn a_tick_ago() -> u64 {
    let since_1970 = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default();
    let since_1601 = (since_1970 + FROM_1601_TO_1970).saturating_sub(CLOCK_TICK);
    u64::try_from(since_1601.as_nanos() / 100).unwrap_or(u64::MAX)
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum Kinship {
    Child,
    TooYoungToTell,
    Stranger,
}

pub(super) struct Births {
    pub(super) parent: u64,
    pub(super) child: u64,
    pub(super) before_the_look: u64,
}

pub(super) fn kinship_of(births: &Births) -> Kinship {
    if births.child < births.parent {
        return Kinship::Stranger;
    }
    if births.child >= births.before_the_look {
        return Kinship::TooYoungToTell;
    }
    Kinship::Child
}

#[derive(Default)]
struct Look {
    children: Vec<(u32, ProcessHandle)>,
    has_one_too_young: bool,
}

fn described(pid: u32) -> Option<StoppedProcess> {
    let program = ProcessHandle::open(pid, Reach::Watch).ok()?.program()?;
    let name = program
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_default();
    Some(StoppedProcess {
        pid,
        name,
        port: None,
        path: program.to_string_lossy().into_owned(),
    })
}

impl Tree {
    pub(crate) fn watch(&self) -> Watch {
        Watch(Arc::downgrade(&self.job))
    }

    fn look_for_children(&self, family: &HashMap<u32, ProcessHandle>) -> Option<Look> {
        let before_the_look = a_tick_ago();
        let mut look = Look::default();
        for listed in toolhelp::processes()? {
            let Some(parent) = family.get(&listed.parent) else {
                continue;
            };
            if family.contains_key(&listed.pid) {
                continue;
            }
            let Ok(process) = ProcessHandle::open(listed.pid, Reach::Control) else {
                continue;
            };
            let (Some(parent), Some(child)) = (parent.started_at(), process.started_at()) else {
                continue;
            };
            if self.job.holds(&process) {
                continue;
            }
            match kinship_of(&Births {
                parent,
                child,
                before_the_look,
            }) {
                Kinship::Child => look.children.push((listed.pid, process)),
                Kinship::TooYoungToTell => look.has_one_too_young = true,
                Kinship::Stranger => {}
            }
        }
        Some(look)
    }

    fn take_children_born_before_the_job(&self, leader: ProcessHandle) {
        let deadline = Instant::now() + ADOPT_BUDGET;
        let mut family = HashMap::from([(self.leader, leader)]);
        while let Some(look) = self.look_for_children(&family) {
            let mut has_taken = false;
            for (pid, process) in look.children {
                match self.job.take(&process) {
                    Ok(()) => has_taken = true,
                    Err(error) => log::warn!(
                        "[proc] child_outside_its_job pid={pid} leader={} reason={error}",
                        self.leader
                    ),
                }
                family.insert(pid, process);
            }
            if !has_taken && !look.has_one_too_young {
                return;
            }
            if Instant::now() >= deadline {
                log::warn!("[proc] children_still_coming leader={}", self.leader);
                return;
            }
            if look.has_one_too_young {
                std::thread::sleep(CLOCK_TICK);
            }
        }
    }

    pub(super) fn take_road(&mut self, road: Road) {
        self.road = road;
    }

    pub(super) fn kill_leader(&self, _leader: &mut Child) -> io::Result<()> {
        self.end_and_wait();
        Ok(())
    }

    fn told(&self, ended: impl IntoIterator<Item = StoppedProcess>) -> ReapReport {
        ReapReport {
            stopped: ended
                .into_iter()
                .filter(|process| process.pid != self.leader)
                .filter(|process| !process.name.eq_ignore_ascii_case(CONSOLE_HOST))
                .collect(),
            is_scanned: true,
        }
    }

    fn end_and_wait(&self) {
        let deadline = Instant::now() + END_BUDGET;
        let left = || deadline.saturating_duration_since(Instant::now());
        let members: Vec<ProcessHandle> = self
            .job
            .members()
            .into_iter()
            .filter_map(|pid| ProcessHandle::open(pid, Reach::Watch).ok())
            .collect();
        self.job.end_all();
        let is_over = self.job.is_empty_within(left())
            && members.iter().all(|member| member.has_ended_within(left()));
        if !is_over {
            log::warn!("[proc] run_not_empty_after_its_end leader={}", self.leader);
        }
    }

    fn end_all(&self) -> Vec<StoppedProcess> {
        let ended = self
            .job
            .members()
            .into_iter()
            .filter_map(described)
            .collect();
        self.end_and_wait();
        ended
    }

    fn with_a_window(&self, members: &HashSet<u32>) -> Option<HashSet<u32>> {
        let mut spared: HashSet<u32> = visible_windows::owners()?
            .into_iter()
            .filter(|pid| *pid != self.leader && members.contains(pid))
            .collect();
        if spared.is_empty() {
            return Some(spared);
        }
        let listed = toolhelp::processes()?;
        loop {
            let started: Vec<u32> = listed
                .iter()
                .filter(|process| members.contains(&process.pid))
                .filter(|process| spared.contains(&process.parent))
                .filter(|process| !spared.contains(&process.pid))
                .map(|process| process.pid)
                .collect();
            if started.is_empty() {
                return Some(spared);
            }
            spared.extend(started);
        }
    }

    fn end_member(&self, pid: u32) {
        let Ok(process) = ProcessHandle::open(pid, Reach::Control) else {
            return;
        };
        if !self.job.holds(&process) {
            return;
        }
        crate::logging::note_kill_failure("a program of a closed terminal", process.end());
    }

    fn end_all_but_windows(&self) -> Vec<StoppedProcess> {
        let deadline = Instant::now() + END_BUDGET;
        let mut ended: HashMap<u32, StoppedProcess> = HashMap::new();
        loop {
            let members: HashSet<u32> = self.job.members().into_iter().collect();
            let Some(spared) = self.with_a_window(&members) else {
                self.end_member(self.leader);
                self.job.let_go();
                break;
            };
            if spared.is_empty() {
                ended.extend(self.end_all().into_iter().map(|one| (one.pid, one)));
                break;
            }
            let others: Vec<u32> = members.difference(&spared).copied().collect();
            let is_late = !others.is_empty() && Instant::now() >= deadline;
            if is_late {
                log::warn!(
                    "[proc] programs_left_by_a_closed_tab leader={} count={}",
                    self.leader,
                    others.len()
                );
            }
            if others.is_empty() || is_late {
                self.job.let_go();
                break;
            }
            for pid in others {
                ended.extend(described(pid).map(|one| (pid, one)));
                self.end_member(pid);
            }
            std::thread::sleep(ROUND_PAUSE);
        }
        ended.into_values().collect()
    }

    pub(crate) fn end(&self, _spawn_id: Option<&str>) -> ReapReport {
        match self.road {
            Road::Run | Road::Tool => self.told(self.end_all()),
            Road::Shell => self.told(self.end_all_but_windows()),
        }
    }

    pub(crate) fn sweep(&self, _ended: &Ended, _spawn_id: Option<&str>) -> ReapReport {
        match self.road {
            Road::Run => self.told(self.end_all()),
            Road::Shell | Road::Tool => {
                self.job.let_go();
                ReapReport::default()
            }
        }
    }

    pub(crate) fn end_what_holds_its_console(&self) -> bool {
        let may_leave_things_open = self.road == Road::Shell;
        if may_leave_things_open {
            return false;
        }
        self.end_and_wait();
        true
    }

    pub(crate) fn terminate(&self) {
        self.end_and_wait();
    }

    pub(crate) fn end_now(&self) {
        self.end_and_wait();
    }

    pub(crate) fn processor_time(&self) -> Option<u64> {
        self.job.usage().map(|usage| usage.processor_time)
    }
}

pub(crate) fn processor_time_of(trees: &[Tree]) -> HashMap<u32, u64> {
    trees
        .iter()
        .filter_map(|tree| Some((tree.leader, tree.processor_time()?)))
        .collect()
}
