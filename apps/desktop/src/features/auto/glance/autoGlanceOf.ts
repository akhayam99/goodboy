import type { TurnState } from '@goodboy/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { NAMES } from '../../../shared/utils/names';
import { planNeedsApprovalOf } from '../../../shared/utils/planNeedsApprovalOf';
import { glanceOf, type Glance } from '../../session/glance/glanceOf';
import { autoTreeWordOf } from '../autoTreeWordOf';
import { MERGED_HOLD_WORDS } from '../mergedHoldWords';
import { projectAskOf } from '../chat/projectAskOf';
import { autoStepCountsOf } from '../autoStepCountsOf';
import { stepsCountTextOf } from '../stepsCountTextOf';
import { dockPlanOf } from '../dockPlanOf';
import { isAutoPausedAtLimit } from '../isAutoPausedAtLimit';
import { joinNouns } from '../joinNouns';
import { planBlockedReasonOf } from '../planBlockedReasonOf';
import { openRoleNouns } from '../openRoleNouns';
import { needsYouRoleNouns } from '../needsYouRoleNouns';
import { runningRoleNouns } from '../runningRoleNouns';

type Params = {
  readonly view: AutoTreeView;
  readonly rootTurn: TurnState | null;
  readonly isEnded: boolean;
  readonly isRunAsking: boolean;
};

type ViewParams = {
  readonly view: AutoTreeView;
};

const stepsSentenceOf = ({ view }: ViewParams): string => {
  if (view.delegations.length === 0) {
    return 'Nothing was delegated';
  }
  return stepsCountTextOf(autoStepCountsOf({ view }));
};

export const autoGlanceOf = ({ view, rootTurn, isEnded, isRunAsking }: Params): Glance => {
  const phase = view.tree.phase;
  const { lead, run } = autoTreeWordOf({ view, rootTurn, isEnded, isRunAsking });
  if (run === 'over' && lead.stop !== 'resting') {
    return glanceOf({ state: 'done', sentence: stepsSentenceOf({ view }) });
  }
  if (lead.stop === 'stopped') {
    return lead.reason === 'stopping'
      ? glanceOf({ state: 'stopping', sentence: '' })
      : glanceOf({ state: 'stopped', sentence: 'Stopped by you. What they wrote is kept.' });
  }
  if (lead.stop === 'resting') {
    return glanceOf({ state: 'done', sentence: 'Write to continue' });
  }
  if (lead.stop === 'waitsForYou' && (lead.reason === 'failed' || lead.reason === 'limit')) {
    const reason = view.tree.blockedReason;
    const hasReason = reason !== null && reason !== '';
    return lead.reason === 'limit'
      ? glanceOf({ state: 'paused', sentence: hasReason ? reason : 'At the limit' })
      : glanceOf({
          state: 'failed',
          sentence: hasReason ? reason : "The Lead couldn't reply",
        });
  }
  if (lead.stop === 'waitsForYou' && view.mergedHold != null) {
    return glanceOf({
      state: 'waiting',
      sentence:
        view.mergedHold.endedAs === 'closed' ? MERGED_HOLD_WORDS.closed : MERGED_HOLD_WORDS.merged,
    });
  }
  const isNamedAsk =
    projectAskOf({ view }) !== null ||
    needsYouRoleNouns({ delegations: view.delegations }).length > 0;
  if (lead.stop === 'waitsForYou' && lead.reason === 'ask' && !isNamedAsk) {
    return glanceOf({ state: 'waiting', sentence: 'The Lead asks' });
  }
  if (phase === 'done' || phase === 'answering') {
    return lead.stop === 'working'
      ? glanceOf({ state: 'running', sentence: 'The Lead is answering' })
      : glanceOf({ state: 'waiting', sentence: 'The Lead asks' });
  }
  const plan = dockPlanOf({ view });
  if (plan?.kind === 'waiting') {
    return glanceOf({
      state: 'waiting',
      word: NAMES.needsApproval,
      sentence: planNeedsApprovalOf({ version: plan.version }),
    });
  }
  if (projectAskOf({ view }) !== null) {
    return glanceOf({ state: 'waiting', sentence: 'The Lead asks which project to use' });
  }
  if (isAutoPausedAtLimit({ view })) {
    return glanceOf({ state: 'paused', sentence: 'At the limit' });
  }
  if (plan?.kind === 'updating' || plan?.kind === 'reading') {
    return glanceOf({ state: 'running', sentence: planBlockedReasonOf({ plan }) ?? '' });
  }
  const nouns = openRoleNouns({ delegations: view.delegations });
  if (phase === 'waiting' && nouns.length > 0) {
    const needsYou = needsYouRoleNouns({ delegations: view.delegations });
    const running = runningRoleNouns({ delegations: view.delegations }).filter(
      (noun) => !needsYou.includes(noun),
    );
    const queued = nouns.filter((noun) => !running.includes(noun) && !needsYou.includes(noun));
    const sentence = [
      ...(needsYou.length === 0
        ? []
        : [`${joinNouns({ nouns: needsYou })} ${needsYou.length === 1 ? 'needs' : 'need'} you`]),
      ...(running.length === 0 ? [] : [`${joinNouns({ nouns: running })} running`]),
      ...(queued.length === 0 ? [] : [`${joinNouns({ nouns: queued })} queued`]),
    ].join(', ');
    return glanceOf({ state: needsYou.length === 0 ? 'running' : 'waiting', sentence });
  }
  if (phase === 'delegating') {
    return glanceOf({ state: 'running', sentence: 'Starting agents' });
  }
  if (phase === 'merging') {
    return glanceOf({ state: 'running', sentence: 'Reading the results' });
  }
  return glanceOf({ state: 'running', sentence: 'Deciding what to do next' });
};
