import type { AppStore } from '../../../store/store';
import type { LeadArgs } from './leadArgs';

export type PlanParams = {
  readonly args: LeadArgs;
  readonly state: AppStore;
};
