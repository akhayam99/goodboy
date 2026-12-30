import type { ProviderAvailability } from '@goodboy/core/providers';
import { PROVIDER_LABEL } from './providerLabel';
import type { ProviderId } from '@goodboy/types';
import {
  REFUSALS_TO_OPEN_BREAKER,
  type ProviderHealth,
} from '../../store/slices/providers/providerHealth';
import { formatAge } from '../../shared/utils/time/formatAge';
import { computerWord } from '../../shared/platform/computerWord';

type ProviderParams = {
  readonly providerId: ProviderId;
};

type AgeParams = {
  readonly health: ProviderHealth;
  readonly nowMs: number;
};

export const cannotCheckTitle = ({ providerId }: ProviderParams): string =>
  `Can't reach ${PROVIDER_LABEL[providerId]} right now`;

export const cannotCheckBody = ({ health, nowMs }: AgeParams): string => {
  const age = formatAge({ from: health.evidence.lastGoodAt, now: nowMs });
  return age === '' ? 'Nothing confirmed yet.' : `Showing the last known state, from ${age}.`;
};

export const breakerTitle = ({
  providerId,
  health,
}: ProviderParams & Pick<AgeParams, 'health'>): string =>
  `${PROVIDER_LABEL[providerId]} refused your last ${Math.max(REFUSALS_TO_OPEN_BREAKER, health.refusals.length)} runs`;

export const breakerBody = ({ providerId }: ProviderParams): string =>
  `${PROVIDER_LABEL[providerId]} says you're signed in on this ${computerWord()}, but it didn't accept the runs.`;

type AvailabilityParams = ProviderParams & {
  readonly availability: ProviderAvailability;
};

type AvailabilityBodyParams = {
  readonly availability: ProviderAvailability;
  readonly nowMs: number;
};

const AVAILABILITY_TITLE = {
  'signed-out': 'is signed out',
  quota: 'is out of quota',
  'rate-limited': 'is rate limited',
  down: "can't be reached",
  available: 'works',
  unknown: 'was not checked',
} as const satisfies Record<ProviderAvailability['state'], string>;

export const availabilityTitle = ({ providerId, availability }: AvailabilityParams): string =>
  `${PROVIDER_LABEL[providerId]} ${AVAILABILITY_TITLE[availability.state]}`;

export const availabilityBody = ({ availability, nowMs }: AvailabilityBodyParams): string => {
  const age = formatAge({ from: availability.checkedAt, now: nowMs });
  const checked = age === '' ? 'Not checked yet.' : `Checked ${age}.`;
  return `${checked} The check runs again on its own, and new work goes to another provider meanwhile.`;
};
