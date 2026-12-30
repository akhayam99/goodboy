import { useState } from 'react';
import { readIsPublic } from '../../hosts/readIsPublic';
import { readJiraTaskKind } from '../../hosts/readJiraTaskKind';
import { readTaskPeople } from '../../hosts/readTaskPeople';
import { readTaskPlaces, type TaskPlaces } from '../../hosts/readTaskPlaces';
import { rememberedContainerOf } from '../../remembered/rememberedContainerOf';
import type {
  JiraTaskKind,
  TaskHost,
  TaskHostId,
  TaskPerson,
  TaskPlace,
  TaskSource,
} from '../../trackerCreateTypes';
import { useKeyedRead, type KeyedRead } from '../../../../shared/hooks/useKeyedRead';

type Params = {
  readonly source: TaskSource;
  readonly hosts: ReadonlyArray<TaskHost>;
};

type PickParams = {
  readonly id: string;
};

type PickHostParams = {
  readonly id: TaskHostId;
};

type PickPersonParams = {
  readonly id: string | null;
};

type PickedPerson = {
  readonly spot: string;
  readonly id: string | null;
};

export type TaskPlaceState = {
  readonly host: TaskHost | null;
  readonly place: TaskPlace | null;
  readonly isPlacePublic: boolean;
  readonly hasPeople: boolean;
  readonly personId: string | null;
  readonly places: KeyedRead<TaskPlaces>;
  readonly people: KeyedRead<ReadonlyArray<TaskPerson>>;
  readonly kind: KeyedRead<JiraTaskKind>;
  readonly pickHost: (params: PickHostParams) => void;
  readonly pickPlace: (params: PickParams) => void;
  readonly pickPerson: (params: PickPersonParams) => void;
};

export const useTaskPlace = ({ source, hosts }: Params): TaskPlaceState => {
  const { workspaceId } = source;
  const [remembered] = useState(() => rememberedContainerOf({ source }));
  const [pickedHostId, setPickedHostId] = useState<TaskHostId | null>(null);
  const [placeByHost, setPlaceByHost] = useState<Partial<Record<TaskHostId, string>>>({});
  const [pickedPerson, setPickedPerson] = useState<PickedPerson | null>(null);

  const wantedHostId = pickedHostId ?? remembered?.hostId;
  const host = hosts.find(({ id }) => id === wantedHostId) ?? hosts[0] ?? null;
  const projectId = host?.projectId ?? null;

  const places = useKeyedRead({
    key: host === null ? null : `${host.id}|${projectId ?? ''}|${host.webUrl}`,
    run: async () =>
      host === null
        ? { places: [], isCut: false, usualId: null }
        : readTaskPlaces({ host, workspaceId }),
  });

  const rememberedId = remembered?.hostId === host?.id ? remembered?.placeId : undefined;
  const pickedId = host === null ? undefined : placeByHost[host.id];
  const wantedIds = source.isPublic ? [pickedId, rememberedId, places.value?.usualId] : [pickedId];
  const place =
    wantedIds
      .map((wanted) => places.value?.places.find(({ id }) => id === wanted))
      .find((found) => found !== undefined) ?? null;
  const spot = host === null || place === null ? null : `${host.id}|${projectId ?? ''}|${place.id}`;

  const peopleHostId = host === null || host.id === 'github' ? null : host.id;
  const people = useKeyedRead<ReadonlyArray<TaskPerson>>({
    key: peopleHostId === null ? null : spot,
    run: async () =>
      peopleHostId === null || place === null
        ? []
        : readTaskPeople({ hostId: peopleHostId, workspaceId, projectId, placeId: place.id }),
  });
  const visibility = useKeyedRead({
    key: host?.id === 'github' && place?.isPublic === null ? spot : null,
    run: async () => (place === null ? null : readIsPublic({ workspaceId, place })),
  });
  const kind = useKeyedRead({
    key: host?.id === 'jira' ? spot : null,
    run: async () => readJiraTaskKind({ workspaceId, projectId, placeId: place?.id ?? '' }),
  });

  return {
    host,
    place,
    isPlacePublic: (place?.isPublic ?? visibility.value) === true,
    hasPeople: peopleHostId !== null,
    personId: pickedPerson !== null && pickedPerson.spot === spot ? pickedPerson.id : null,
    places,
    people,
    kind,
    pickHost: ({ id }) => setPickedHostId(id),
    pickPlace: ({ id }) => {
      if (host !== null) {
        setPlaceByHost((current) => ({ ...current, [host.id]: id }));
      }
    },
    pickPerson: ({ id }) => {
      if (spot !== null) {
        setPickedPerson({ spot, id });
      }
    },
  };
};
