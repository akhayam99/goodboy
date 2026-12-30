use std::collections::HashMap;
use std::io;
use std::process::{Child, Command};

use super::{Ended, Road};
use crate::proc::reap::{reap, tree_cpu, trees_cpu, ReapParams, ReapReport};

#[derive(Debug, Clone)]
pub(crate) struct Tree {
    leader: u32,
    road: Road,
}

pub(super) fn start(command: &mut Command) -> io::Result<(Child, Tree)> {
    let child = command.spawn()?;
    let tree = Tree::led_by(child.id());
    Ok((child, tree))
}

impl Tree {
    pub(super) fn led_by(leader: u32) -> Self {
        Self {
            leader,
            road: Road::Run,
        }
    }

    pub(super) fn take_road(&mut self, road: Road) {
        self.road = road;
    }

    pub(super) fn kill_leader(&self, leader: &mut Child) -> io::Result<()> {
        leader.kill()
    }

    pub(crate) fn end(&self, spawn_id: Option<&str>) -> ReapReport {
        reap(ReapParams {
            leader_pid: Some(self.leader),
            is_leader_exited: false,
            spawn_id,
        })
    }

    pub(crate) fn sweep(&self, _ended: &Ended, spawn_id: Option<&str>) -> ReapReport {
        if self.road == Road::Tool {
            return ReapReport::default();
        }
        reap(ReapParams {
            leader_pid: Some(self.leader),
            is_leader_exited: true,
            spawn_id,
        })
    }

    pub(crate) fn terminate(&self) {
        crate::process_group::terminate(self.leader);
    }

    pub(crate) fn end_now(&self) {
        crate::process_group::kill(self.leader);
    }

    pub(crate) fn processor_time(&self) -> Option<u64> {
        tree_cpu(self.leader)
    }
}

pub(crate) fn processor_time_of(trees: &[Tree]) -> HashMap<u32, u64> {
    let leaders: Vec<u32> = trees.iter().map(|tree| tree.leader).collect();
    trees_cpu(&leaders)
}
