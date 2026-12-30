import type { DelegateChildSpec } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import { textFieldOf } from '../../../../shared/utils/textFieldOf';

type Params = {
  readonly child: DelegateChildSpec;
  readonly original: AutoDelegation;
};

type CardWords = Pick<DelegateChildSpec, 'goal' | 'outline'>;

type StoredParams = Pick<Params, 'original'>;

const storedOutlineOf = ({ original }: StoredParams): ReadonlyArray<string> => {
  const stored = original.request['outline'];
  return Array.isArray(stored)
    ? stored.filter((entry): entry is string => typeof entry === 'string')
    : [];
};

export const retryCardWordsOf = ({ child, original }: Params): CardWords => {
  if (child.task !== '' || child.goal !== undefined || child.outline !== undefined) {
    return {
      ...(child.goal !== undefined && { goal: child.goal }),
      ...(child.outline !== undefined && { outline: child.outline }),
    };
  }
  const goal = textFieldOf({ source: original.request, key: 'goal' });
  const outline = storedOutlineOf({ original });
  return {
    ...(goal !== null && { goal }),
    ...(outline.length > 0 && { outline }),
  };
};
