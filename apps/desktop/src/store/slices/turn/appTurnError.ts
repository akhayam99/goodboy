const APP_TURN_ERROR_CODE = 'APP_TURN_ERROR';

const MESSAGE = 'Goodboy hit an internal error and stopped this run';

type CreateParams = {
  readonly cause: unknown;
};

type IsParams = {
  readonly error: unknown;
};

type AppTurnError = Error & {
  readonly code: string;
  readonly cause: unknown;
};

const create = ({ cause }: CreateParams): AppTurnError =>
  Object.assign(new Error(MESSAGE), { code: APP_TURN_ERROR_CODE, cause });

const is = ({ error }: IsParams): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  error.code === APP_TURN_ERROR_CODE;

export const appTurnError = { message: MESSAGE, create, is };
