import type { MailAccountFailure, MailFailureKind } from '@goodboy/types';

type Params = {
  readonly failure: MailAccountFailure;
};

const SOON: ReadonlySet<MailFailureKind> = new Set([
  'network',
  'timeout',
  'mac_busy',
  'mac_loading',
  'mac_mail',
  'failed',
]);

export const isMailTriedSoon = ({ failure }: Params): boolean => SOON.has(failure.kind);
