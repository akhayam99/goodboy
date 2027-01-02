type Params = {
  readonly ids: ReadonlyArray<string>;
  readonly share: string | undefined;
};

const SHARE = /^([1-9])\/([1-9])$/;

export const sceneShareOf = ({ ids, share }: Params): ReadonlyArray<string> => {
  if (share === undefined || share === '') {
    return ids;
  }
  const match = SHARE.exec(share);
  const index = Number(match?.[1]);
  const count = Number(match?.[2]);
  if (match === null || index > count) {
    throw new Error(`GOODBOY_SCENE_SHARE takes a share such as 1/2, got ${share}`);
  }
  return ids.filter((_, place) => place % count === index - 1);
};
