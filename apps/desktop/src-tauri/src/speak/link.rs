use std::io::BufWriter;

use super::wire::{read_frame, write_request, Frame, Request};
use crate::proc::engine_helper::{start_helper, HelperCommand, HelperProcess};
use crate::proc::helper_frames::{listen, Inbox};

pub(crate) enum Heard {
    Frame(Frame),
    Closed,
}

pub(crate) type Deliver = Box<dyn FnMut(Heard) -> bool + Send>;
pub(crate) type Room = Box<dyn FnMut() + Send>;

pub(crate) struct Ears {
    pub deliver: Deliver,
    pub wait_for_room: Room,
}

pub(crate) trait Line: Send {
    fn send(&mut self, request: &Request) -> Result<(), String>;
}

pub(crate) trait Launcher: Send + Sync {
    fn is_present(&self) -> bool;

    fn launch(&self, ears: Ears) -> Result<Box<dyn Line>, String>;
}

pub(crate) struct ProcessLauncher {
    command: HelperCommand,
}

struct ProcessLine {
    process: HelperProcess,
}

impl ProcessLauncher {
    pub(crate) fn new(command: HelperCommand) -> Self {
        ProcessLauncher { command }
    }
}

impl Launcher for ProcessLauncher {
    fn is_present(&self) -> bool {
        self.command.program.is_file()
    }

    fn launch(&self, ears: Ears) -> Result<Box<dyn Line>, String> {
        let mut process = start_helper(&self.command)
            .map_err(|error| format!("the reply voice did not start: {error}"))?;
        let Some(stdout) = process.take_stdout() else {
            return Err("the reply voice has no output".to_string());
        };
        let Ears {
            mut deliver,
            mut wait_for_room,
        } = ears;
        listen(
            stdout,
            "speak-helper-reader",
            move |stdout| {
                wait_for_room();
                read_frame(stdout)
            },
            move |heard| match heard {
                Inbox::Frame(frame) => deliver(Heard::Frame(frame)),
                Inbox::Closed => deliver(Heard::Closed),
            },
        )
        .map_err(|error| format!("the reply voice reader did not start: {error}"))?;
        Ok(Box::new(ProcessLine { process }))
    }
}

impl Line for ProcessLine {
    fn send(&mut self, request: &Request) -> Result<(), String> {
        let written = {
            let Some(stdin) = self.process.stdin() else {
                return Err("the reply voice has no input".to_string());
            };
            let mut writer = BufWriter::new(stdin);
            write_request(&mut writer, request)
        };
        if let Err(error) = written {
            self.process.stop();
            return Err(format!("the reply voice stopped: {error}"));
        }
        Ok(())
    }
}

#[cfg(all(test, unix))]
mod tests;
