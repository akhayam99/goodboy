import type { ProjectId, WorkspaceId } from '@goodboy/types';

export type TaskHostId = 'linear' | 'jira' | 'gitlab' | 'github';

export type TaskSourceKind = 'slack' | 'mail';

export type TaskSource = {
  readonly kind: TaskSourceKind;
  readonly workspaceId: WorkspaceId;
  readonly isPublic: boolean;
  readonly permalink: string;
  readonly title: string;
  readonly quote: string;
  readonly quoteName: string;
  readonly analysis?: string;
  readonly linkName: string;
};

export type TaskHost = {
  readonly id: TaskHostId;
  readonly projectId: ProjectId | null;
  readonly webUrl: string;
  readonly usualPlaceId: string | null;
};

export type TaskPlace = {
  readonly id: string;
  readonly name: string;
  readonly isPublic: boolean | null;
};

export type TaskPerson = {
  readonly id: string;
  readonly name: string;
};

export type CreatedTask = {
  readonly key: string;
  readonly url: string;
  readonly isPersonLost?: boolean;
};

export type JiraTaskKind = {
  readonly typeId: string;
  readonly typeName: string;
  readonly needs: ReadonlyArray<string>;
  readonly isPersonNeeded: boolean;
};

export type RememberedContainer = {
  readonly hostId: TaskHostId;
  readonly placeId: string;
};

export type TaskMadeParams = {
  readonly task: CreatedTask;
  readonly isFormOver: boolean;
};

export type TaskShareParams = {
  readonly text: string;
};
