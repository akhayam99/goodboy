use std::borrow::Borrow;
use std::io;
use std::ops::{Deref, DerefMut};
use std::process::{Child, Command, Output};

#[cfg(unix)]
#[path = "tree/unix.rs"]
mod system;
#[cfg(windows)]
#[path = "tree/windows.rs"]
mod system;

#[cfg(windows)]
pub(crate) use system::{adopt, AdoptParams};
pub(crate) use system::{processor_time_of, Tree};

#[cfg(all(test, windows))]
mod windows_tests;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Road {
    Run,
    Shell,
    Tool,
}

pub(crate) struct Ended(());

impl Ended {
    pub(crate) fn once_waited(leader: &Child) -> Self {
        crate::proc::leader_exit::hold_until_exited(leader);
        Self(())
    }

    pub(crate) fn told_by(_status: &std::process::ExitStatus) -> Self {
        Self(())
    }

    #[cfg(windows)]
    pub(crate) fn seen(leader: &crate::proc::process_handle::ProcessHandle) -> Option<Self> {
        leader.has_ended().then_some(Self(()))
    }
}

pub(crate) struct Started {
    child: Child,
    tree: Tree,
}

impl Started {
    pub(crate) fn tree(&self) -> &Tree {
        &self.tree
    }

    pub(crate) fn on(mut self, road: Road) -> Self {
        self.tree.take_road(road);
        self
    }

    pub(crate) fn kill(&mut self) -> io::Result<()> {
        self.tree.kill_leader(&mut self.child)
    }

    pub(crate) fn wait_until_ended(&self) -> Ended {
        Ended::once_waited(&self.child)
    }

    pub(crate) fn into_output(self) -> io::Result<Output> {
        let Self { child, tree } = self;
        let output = child.wait_with_output();
        tree.sweep(&Ended(()), None);
        output
    }
}

impl Deref for Started {
    type Target = Child;

    fn deref(&self) -> &Child {
        &self.child
    }
}

impl DerefMut for Started {
    fn deref_mut(&mut self) -> &mut Child {
        &mut self.child
    }
}

impl Borrow<Child> for Started {
    fn borrow(&self) -> &Child {
        &self.child
    }
}

#[cfg(unix)]
impl From<Child> for Started {
    fn from(child: Child) -> Self {
        let tree = Tree::led_by(child.id());
        Self { child, tree }
    }
}

pub(crate) struct StartParams<'a> {
    pub(crate) command: &'a mut Command,
    pub(crate) road: Road,
}

pub(crate) fn start(StartParams { command, road }: StartParams<'_>) -> io::Result<Started> {
    let (child, tree) = system::start(command)?;
    Ok(Started { child, tree }.on(road))
}
