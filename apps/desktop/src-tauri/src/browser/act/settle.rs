use std::time::{Duration, Instant};

use super::acts::Env;

const JUST_ACTED_MS: i64 = 2_500;
const AFTER_ACT: Duration = Duration::from_millis(250);
const STEP: Duration = Duration::from_millis(100);
const LONGEST: Duration = Duration::from_millis(2_500);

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
    let begun = Instant::now();
    let mut rested = Duration::ZERO;
    let mut loading = Vec::new();
    while rested.max(begun.elapsed()) < LONGEST {
        loading = env.page.traffic().loading;
        loading.retain(|id| !lend.stillness.has_waited_for(id));
        if loading.is_empty() {
            if rested > Duration::ZERO {
                env.page.rest(STEP);
            }
            return;
        }
        if lend_now().is_none_or(|now| now.generation != lend.generation) {
            return;
        }
        env.page.rest(STEP);
        rested += STEP;
    }
    loading.extend(env.page.traffic().loading);
    env.registry.update_lend(tab_id, |held| {
        if held.generation == lend.generation {
            held.stillness.wait_no_more_for(loading);
        }
    });
}

#[cfg(test)]
mod tests {
    use super::super::tests::{control, Rig};
    use super::super::traffic::Traffic;
    use super::*;

    #[test]
    fn a_page_that_answers_slowly_is_not_waited_for_longer() {
        let mut rig = Rig::new(true, control("Save"));
        rig.page.slow_by = Duration::from_millis(250);
        rig.page.traffic.replace(Traffic {
            loading: vec!["r1".into()],
            ..Traffic::default()
        });
        let begun = Instant::now();

        rig.run(|env| settle(env, "t1"));

        let took = begun.elapsed();
        assert!(took >= LONGEST, "{took:?}");
        assert!(took < LONGEST + Duration::from_secs(1), "{took:?}");
        let lend = rig.lend().expect("lent");
        assert!(lend.stillness.has_waited_for("r1"));
    }
}
