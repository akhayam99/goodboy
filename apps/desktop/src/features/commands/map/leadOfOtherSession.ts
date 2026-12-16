import type { AppStore } from '../../../store/store';
import type { Blocked } from '../blocked';
import type { LeadArgs } from './leadArgs';

type Params = {
  readonly args: LeadArgs;
  readonly state: AppStore;
};

export const leadOfOtherSession = ({ args, state }: Params): Blocked | null =>
  (state.autoTreeViews?.[args.session] ?? []).some((view) => view.tree.rootAgentId === args.lead)
    ? null
    : { reason: 'That Lead belongs to another session.' };
