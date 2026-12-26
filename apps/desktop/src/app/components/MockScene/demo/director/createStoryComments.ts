import { nowIso } from '../../../../../store/slices/project-mounts/nowIso';

type StoryComment = {
  readonly id: number;
  readonly user: { readonly login: string; readonly avatar_url: null };
  readonly body: string;
  readonly created_at: string;
  readonly html_url: string;
};

type AddParams = {
  readonly body: string;
};

export type StoryComments = {
  readonly list: () => ReadonlyArray<StoryComment>;
  readonly add: (params: AddParams) => StoryComment;
};

const FIRST_ID = 9001;

export const createStoryComments = (): StoryComments => {
  let comments: ReadonlyArray<StoryComment> = [];
  return {
    list: () => comments,
    add: ({ body }) => {
      const id = FIRST_ID + comments.length;
      const comment = {
        id,
        user: { login: 'dana-r', avatar_url: null },
        body,
        created_at: nowIso({}),
        html_url: `https://github.com/harborline/payments-api/pull/318#issuecomment-${id}`,
      };
      comments = [...comments, comment];
      return comment;
    },
  };
};
