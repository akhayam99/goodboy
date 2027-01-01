import { useState } from 'react';
import type { HistorySecret, LookedAt } from '../../../../shared/lib/folderPublish/publishPlan';
import { heldKeyOf } from '../heldKeyOf';
import { isSecretLookedAt } from '../isSecretLookedAt';

type Params = {
  readonly secrets: ReadonlyArray<HistorySecret>;
};

type SecretParams = {
  readonly secret: HistorySecret;
};

type KeepParams = {
  readonly lookedAt: ReadonlyArray<LookedAt>;
};

export type LookedAtModel = {
  readonly secrets: ReadonlyArray<HistorySecret>;
  readonly lookedAt: ReadonlyArray<LookedAt>;
  readonly unseenCount: number;
  readonly isTicked: (params: SecretParams) => boolean;
  readonly toggle: (params: SecretParams) => void;
  readonly keep: (params: KeepParams) => void;
};

export const useLookedAt = ({ secrets }: Params): LookedAtModel => {
  const [ticks, setTicks] = useState<ReadonlyArray<LookedAt>>([]);
  const isTicked = ({ secret }: SecretParams): boolean =>
    heldKeyOf({ secret }) === null && isSecretLookedAt({ secret, lookedAt: ticks });
  const ticked = secrets.filter((secret) => isTicked({ secret }));
  return {
    secrets,
    lookedAt: ticked.map(({ path, versions }) => ({
      path,
      blobs: versions.map(({ blob }) => blob),
    })),
    unseenCount: secrets.length - ticked.length,
    isTicked,
    toggle: ({ secret }) => {
      const { path, versions } = secret;
      const wasTicked = isTicked({ secret });
      setTicks((current) => {
        const others = current.filter((seen) => seen.path !== path);
        return wasTicked ? others : [...others, { path, blobs: versions.map(({ blob }) => blob) }];
      });
    },
    keep: ({ lookedAt }) => setTicks((current) => [...current, ...lookedAt]),
  };
};
