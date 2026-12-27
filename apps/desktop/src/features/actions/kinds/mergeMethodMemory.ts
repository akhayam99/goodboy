import type { PrMergeMethod } from '@goodboy/types';
import { STORAGE_PREFIXES, persistedPref } from '../../../shared/lib/storage-keys';
import { storageKeyOf } from '../../../shared/lib/storageKeyOf';

type RequestParams = {
  readonly url: string | null;
};

type WriteParams = RequestParams & {
  readonly method: PrMergeMethod;
};

const METHOD_BY_NAME = new Map<string, PrMergeMethod>([
  ['squash', 'squash'],
  ['merge', 'merge'],
  ['rebase', 'rebase'],
]);

const NUMBER_PATH = /\/(?:-\/merge_requests|pull-requests|pull)\/\d+$/;

const lastMethodPref = ({ url }: RequestParams) =>
  url === null || !NUMBER_PATH.test(url)
    ? null
    : persistedPref<PrMergeMethod | null>({
        key: storageKeyOf({
          prefix: STORAGE_PREFIXES.mergeMethod,
          id: url.replace(NUMBER_PATH, ''),
        }),
        fallback: null,
        parse: METHOD_BY_NAME.get.bind(METHOD_BY_NAME),
        serialize: String,
      });

export const mergeMethodMemory = {
  read: ({ url }: RequestParams): PrMergeMethod | null => lastMethodPref({ url })?.read() ?? null,
  write: ({ url, method }: WriteParams): void => lastMethodPref({ url })?.write(method),
};
