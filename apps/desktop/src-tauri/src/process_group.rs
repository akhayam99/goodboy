use std::process::Command;

#[cfg(unix)]
use std::time::Duration;

#[cfg(unix)]
const GROUP_DRAIN_POLLS: u32 = 6;
#[cfg(unix)]
const GROUP_DRAIN_INTERVAL: Duration = Duration::from_millis(50);

pub const CAN_TERMINATE: bool = cfg!(unix);

#[cfg(unix)]
pub fn isolate(command: &mut Command) {
    use std::os::unix::process::CommandExt;
    command.process_group(0);
}

#[cfg(not(unix))]
pub fn isolate(_command: &mut Command) {}

#[cfg(unix)]
pub fn terminate(pid: u32) {
    use crate::proc::signal::{self, Signal};
    if signal::send_to_group(pid, Signal::Terminate).is_err() {
        let _ = signal::send(pid, Signal::Kill);
        return;
    }
    for _ in 0..GROUP_DRAIN_POLLS {
        std::thread::sleep(GROUP_DRAIN_INTERVAL);
        if !signal::group_has_members(pid) {
            return;
        }
    }
    let _ = signal::send_to_group(pid, Signal::Kill);
}

#[cfg(windows)]
pub fn terminate(pid: u32) {
    crate::proc::job::terminate_leader(pid);
}

#[cfg(unix)]
pub fn kill(pid: u32) {
    use crate::proc::signal::{self, Signal};
    if signal::send_to_group(pid, Signal::Kill).is_err() {
        let _ = signal::send(pid, Signal::Kill);
    }
}

#[cfg(windows)]
pub fn kill(pid: u32) {
    crate::proc::job::terminate_leader(pid);
}

#[cfg(all(test, unix))]
mod tests {
    use super::*;
    use std::io::{BufRead, BufReader};
    use std::process::Stdio;

    fn is_alive(pid: libc::pid_t) -> bool {
        crate::proc::signal::exists(pid as u32)
    }

    #[test]
    fn terminate_stops_a_backgrounded_grandchild() {
        let mut command = Command::new("/bin/sh");
        command
            .arg("-c")
            .arg("sleep 30 & echo $!; wait")
            .stdout(Stdio::piped());
        isolate(&mut command);
        let mut child = command.spawn().expect("spawn sh");
        let mut line = String::new();
        BufReader::new(child.stdout.take().expect("stdout"))
            .read_line(&mut line)
            .expect("read grandchild pid");
        let grandchild: libc::pid_t = line.trim().parse().expect("grandchild pid");
        assert!(is_alive(grandchild));

        terminate(child.id());
        let _ = child.wait();

        let mut alive = true;
        for _ in 0..60 {
            if !is_alive(grandchild) {
                alive = false;
                break;
            }
            std::thread::sleep(Duration::from_millis(50));
        }
        assert!(!alive, "the grandchild survived its group's termination");
    }

    #[test]
    fn terminate_falls_back_to_the_leader_outside_a_group() {
        let mut child = Command::new("sleep")
            .arg("30")
            .spawn()
            .expect("spawn sleep");
        terminate(child.id());
        let status = child.wait().expect("wait");
        assert!(!status.success());
    }
}
