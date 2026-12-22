import type { evalFixture } from '../evalWorld';
import type { MountSpec } from './mountSpec';

type Params = {
  readonly fx: ReturnType<typeof evalFixture>;
};

export const mountSpecsOf = ({ fx }: Params) => {
  const s1: MountSpec = {
    id: 'mount-s1',
    session: fx.s1,
    project: fx.ledger,
    branch: 'nw/fix-settlement-rounding',
    path: '/w/ledger-core-rounding',
    ahead: 2,
    behind: 3,
    unpushed: 2,
  };
  const s2: MountSpec = {
    id: 'mount-s2',
    session: fx.s2,
    project: fx.payments,
    branch: 'nw/webhook-retry',
    path: '/w/payments-api-webhooks',
    ahead: 2,
    behind: 3,
    unpushed: 2,
    request: 'open',
  };
  const s3: MountSpec = {
    id: 'mount-s3',
    session: fx.s3,
    project: fx.notify,
    branch: 'nw/webhook-signature',
    path: '/w/notify-relay-signature',
    ahead: 1,
    behind: 0,
    unpushed: 0,
  };
  const s2Ledger: MountSpec = {
    id: 'mount-s2-ledger',
    session: fx.s2,
    project: fx.ledger,
    branch: 'nw/webhook-ledger',
    path: '/w/ledger-core-webhooks',
    ahead: 1,
    behind: 2,
    unpushed: 0,
  };
  const s2Notify: MountSpec = {
    id: 'mount-s2-notify',
    session: fx.s2,
    project: fx.notify,
    branch: 'nw/webhook-relay',
    path: '/w/notify-relay-webhooks',
    ahead: 1,
    behind: 0,
    unpushed: 0,
  };
  return { s1, s2, s3, s2Ledger, s2Notify };
};
