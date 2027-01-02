import { RULES_UNREAD, ruleAgainstOf, type RunAct } from '@goodboy/core/permissions';
import type { HoldingRules } from './readHoldingRules';

type Params = {
  readonly rules: HoldingRules;
  readonly act: RunAct;
};

export const holdingRuleOf = ({ rules, act }: Params): string | null =>
  rules === null ? RULES_UNREAD : ruleAgainstOf({ rules, act });
