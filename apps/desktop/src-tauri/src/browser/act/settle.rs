use std::time::Duration;

use super::acts::Env;

const JUST_ACTED_MS: i64 = 2_500;
const AFTER_ACT: Duration = Duration::from_millis(250);
const STEP: Duration = Duration::from_millis(100);
const MAX_STEPS: usize = 25;

pub(crate) fn settle(env: &Env<'_>, tab_id: &str) {
    let lend_now = || env.registry.lend_of(tab_id).filter(|lend| lend.act.can_act);
    let Some(lend) = lend_now() else {
        return;
    };
    let has_just_acted = lend
        .act
        .last_act
        .as_ref()
        .is_some_and(|act| env.now_ms - act.at < JUST_ACTED_MS);
    if has_just_acted {
        env.page.rest(AFTER_ACT);
    }
    let mut loading = Vec::new();
    for step in 0..MAX_STEPS {
        loading = env.page.traffic().loading;
        loading.retain(|id| !lend.stillness.has_waited_for(id));
        if loading.is_empty() {
            if step > 0 {
                env.page.rest(STEP);
            }
            return;
        }
        if lend_now().is_none_or(|now| now.generation != lend.generation) {
            return;
        }
        env.page.rest(STEP);
    }
    loading.extend(env.page.traffic().loading);
    env.registry.update_lend(tab_id, |held| {
        if held.generation == lend.generation {
            held.stillness.wait_no_more_for(loading);
        }
    });
}
