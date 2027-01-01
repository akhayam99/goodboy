import { getModelDescriptor } from '@goodboy/core/providers';

type Params = {
  readonly model: string;
  readonly tokens?: number | null;
};

export const chatRoomOf = ({ model, tokens = null }: Params): number | null => {
  const descriptor = getModelDescriptor({ id: model });
  if (descriptor === null || descriptor === undefined) {
    return null;
  }
  const { autoCompactWindow, contextWindow } = descriptor;
  return autoCompactWindow === undefined || (tokens ?? 0) > autoCompactWindow
    ? contextWindow
    : autoCompactWindow;
};
