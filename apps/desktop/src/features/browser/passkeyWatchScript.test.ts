// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { runInNewContext } from 'vm';
import { afterEach, describe, expect, it, vi } from 'vitest';

const SCRIPT = readFileSync(
  join(__dirname, '..', '..', '..', 'src-tauri', 'src', 'browser', 'passkey.js'),
  'utf8',
);

type Sent = {
  readonly kind: string;
  readonly ask?: number;
  readonly options?: Record<string, unknown>;
};

type Reply = (message: Sent) => unknown;

type Bridge = 'ready' | 'missing' | 'throwing';

type PageParams = {
  readonly bridge?: Bridge;
  readonly reply?: Reply;
  readonly hasPasskeyApi?: boolean;
  readonly knownCapabilities?: Record<string, boolean>;
};

type Settled = {
  readonly value?: unknown;
  readonly error?: unknown;
};

type SettleParams = {
  readonly promise: unknown;
};

type TextParams = {
  readonly text: string;
};

type RawParams = {
  readonly raw: string;
};

type ValueParams = {
  readonly value: unknown;
};

type BufferParams = {
  readonly buffer: unknown;
};

type CredentialCall = (options?: unknown) => Promise<string>;

type Shaped = {
  readonly id: string;
  readonly rawId: ArrayBuffer;
  readonly type: string;
  readonly authenticatorAttachment: string;
  readonly response: Record<string, unknown> & {
    readonly getTransports: () => ReadonlyArray<string>;
    readonly getPublicKeyAlgorithm: () => number;
    readonly getAuthenticatorData: () => ArrayBuffer;
    readonly getPublicKey: () => ArrayBuffer;
  };
  readonly getClientExtensionResults: () => unknown;
  readonly toJSON: () => unknown;
};

type Statics = {
  isUserVerifyingPlatformAuthenticatorAvailable: () => Promise<boolean>;
  isConditionalMediationAvailable: () => Promise<boolean>;
  getClientCapabilities?: () => Promise<Record<string, boolean>>;
};

const bytes = ({ text }: TextParams): Uint8Array => new TextEncoder().encode(text);

const textOf = ({ buffer }: BufferParams): string => {
  if (!(buffer instanceof ArrayBuffer)) {
    throw new Error('Not a buffer.');
  }
  return new TextDecoder().decode(new Uint8Array(buffer));
};

const plain = <Value>(value: Value): Value => {
  const copy: Value = JSON.parse(JSON.stringify(value));
  return copy;
};

const sentOf = ({ raw }: RawParams): Sent => {
  const sent: Sent = JSON.parse(raw);
  return sent;
};

const isShaped = (value: unknown): value is Shaped =>
  typeof value === 'object' && value !== null && 'rawId' in value && 'response' in value;

const shapedOf = ({ value }: ValueParams): Shaped => {
  if (!isShaped(value)) {
    throw new Error('Not a credential.');
  }
  return value;
};

const settle = async ({ promise }: SettleParams): Promise<Settled> => {
  try {
    return { value: await promise };
  } catch (error: unknown) {
    return { error };
  }
};

const CREATED = {
  created: {
    credentialId: 'aWQtb25l',
    clientDataJSON: 'Y2xpZW50',
    attestationObject: 'YXR0ZXN0',
    authenticatorData: 'YXV0aA',
    publicKey: 'a2V5',
    hasCredProps: true,
  },
};

const ASSERTED = {
  asserted: {
    credentialId: 'aWQtb25l',
    clientDataJSON: 'Y2xpZW50',
    authenticatorData: 'YXV0aA',
    signature: 'c2ln',
    userHandle: 'ZGFuYQ',
  },
};

const CREATE_OPTIONS = {
  publicKey: {
    challenge: new Uint8Array([0xfb, 0xff, 0x00]),
    rp: { id: 'harborline.test', name: 'Harborline' },
    user: { id: bytes({ text: 'dana' }), name: 'dana@harborline.test', displayName: 'Dana' },
    pubKeyCredParams: [
      { type: 'public-key', alg: -7 },
      { type: 'public-key', alg: -257 },
      { type: 'other', alg: -8 },
    ],
    excludeCredentials: [
      { type: 'public-key', id: bytes({ text: 'old' }).buffer },
      { type: 'other', id: bytes({ text: 'skip' }) },
    ],
    authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required' },
    extensions: { credProps: true },
    timeout: 60_000,
  },
};

const GET_OPTIONS = {
  publicKey: {
    challenge: bytes({ text: 'sign' }),
    rpId: 'harborline.test',
    allowCredentials: [
      { type: 'public-key', id: bytes({ text: 'old' }), transports: ['internal'] },
    ],
  },
};

const THROWING_OPTIONS = Object.defineProperty({}, 'publicKey', {
  get() {
    throw new Error('options-gone');
  },
});

const page = ({
  bridge = 'ready',
  reply = () => CREATED,
  hasPasskeyApi = true,
  knownCapabilities,
}: PageParams = {}) => {
  const answer = Promise.resolve('from the engine');
  const get = vi.fn<CredentialCall>(() => answer);
  const create = vi.fn<CredentialCall>(() => answer);
  const credentials = { get, create };
  const postMessage = vi.fn(async (raw: string) => JSON.stringify(await reply(sentOf({ raw }))));
  const PublicKeyCredential: Statics & (new () => object) = Object.assign(class {}, {
    isUserVerifyingPlatformAuthenticatorAvailable: () => Promise.resolve(false),
    isConditionalMediationAvailable: () => Promise.resolve(true),
  });
  class AuthenticatorAttestationResponse {}
  class AuthenticatorAssertionResponse {}
  const statics: Statics = PublicKeyCredential;
  if (knownCapabilities !== undefined) {
    statics.getClientCapabilities = () => Promise.resolve(knownCapabilities);
  }
  const handlers = { goodboyPasskey: { postMessage } };
  const window: Record<string, unknown> = hasPasskeyApi
    ? { PublicKeyCredential, AuthenticatorAttestationResponse, AuthenticatorAssertionResponse }
    : {};
  if (bridge === 'ready') {
    window.webkit = { messageHandlers: handlers };
  }
  if (bridge === 'throwing') {
    Object.defineProperty(window, 'webkit', {
      get() {
        throw new Error('bridge-gone');
      },
    });
  }
  runInNewContext(SCRIPT, {
    navigator: { credentials },
    window,
    setTimeout,
    ArrayBuffer,
    Uint8Array,
    DOMException,
    TypeError,
    btoa,
    atob,
  });
  const attachHandler = () => {
    window.webkit = { messageHandlers: handlers };
  };
  const sent = (): ReadonlyArray<Sent> => postMessage.mock.calls.map(([raw]) => sentOf({ raw }));
  return {
    credentials,
    get,
    create,
    answer,
    postMessage,
    sent,
    attachHandler,
    statics,
    PublicKeyCredential,
    AuthenticatorAttestationResponse,
    AuthenticatorAssertionResponse,
  };
};

afterEach(() => {
  vi.useRealTimers();
});

describe('the passkey wrap: creating', () => {
  it('sends the options as plain values and never runs the engine request', async () => {
    const tab = page();

    await tab.credentials.create(CREATE_OPTIONS);

    expect(tab.create).not.toHaveBeenCalled();
    expect(tab.sent()).toEqual([
      {
        kind: 'create',
        ask: 1,
        options: {
          challenge: '-_8A',
          rpId: 'harborline.test',
          userId: 'ZGFuYQ',
          userName: 'dana@harborline.test',
          algorithms: [-7, -257],
          exclude: ['b2xk'],
          attachment: 'platform',
          wantsCredProps: true,
          timeout: 60_000,
        },
      },
    ]);
  });

  it('answers with a real credential of the page', async () => {
    const tab = page();

    const credential = shapedOf({ value: await tab.credentials.create(CREATE_OPTIONS) });

    expect(credential).toBeInstanceOf(tab.PublicKeyCredential);
    expect(credential.response).toBeInstanceOf(tab.AuthenticatorAttestationResponse);
    expect(credential.id).toBe('aWQtb25l');
    expect(textOf({ buffer: credential.rawId })).toBe('id-one');
    expect(credential.type).toBe('public-key');
    expect(credential.authenticatorAttachment).toBe('platform');
    expect(textOf({ buffer: credential.response.clientDataJSON })).toBe('client');
    expect(textOf({ buffer: credential.response.attestationObject })).toBe('attest');
    expect(textOf({ buffer: credential.response.getAuthenticatorData() })).toBe('auth');
    expect(textOf({ buffer: credential.response.getPublicKey() })).toBe('key');
    expect(plain(credential.response.getTransports())).toEqual(['internal']);
    expect(credential.response.getPublicKeyAlgorithm()).toBe(-7);
    expect(plain(credential.getClientExtensionResults())).toEqual({ credProps: { rk: true } });
    expect(plain(credential.toJSON())).toEqual({
      id: 'aWQtb25l',
      rawId: 'aWQtb25l',
      type: 'public-key',
      authenticatorAttachment: 'platform',
      clientExtensionResults: { credProps: { rk: true } },
      response: {
        clientDataJSON: 'Y2xpZW50',
        attestationObject: 'YXR0ZXN0',
        authenticatorData: 'YXV0aA',
        publicKey: 'a2V5',
        publicKeyAlgorithm: -7,
        transports: ['internal'],
      },
    });
  });

  it('reports no credProps when the page did not ask', async () => {
    const tab = page({ reply: () => ({ created: { ...CREATED.created, hasCredProps: false } }) });

    const credential = shapedOf({ value: await tab.credentials.create(CREATE_OPTIONS) });

    expect(plain(credential.getClientExtensionResults())).toEqual({});
  });

  it('falls back to the display name and says so when no listed key type is usable', async () => {
    const tab = page();
    const publicKey = {
      ...CREATE_OPTIONS.publicKey,
      rp: { name: 'Harborline' },
      user: { id: bytes({ text: 'dana' }), displayName: 'Dana' },
      pubKeyCredParams: [{ type: 'other', alg: -7 }],
      excludeCredentials: undefined,
      authenticatorSelection: undefined,
      extensions: undefined,
      timeout: undefined,
    };

    await tab.credentials.create({ publicKey });

    expect(tab.sent()[0]?.options).toEqual({
      challenge: '-_8A',
      rpId: null,
      userId: 'ZGFuYQ',
      userName: 'Dana',
      algorithms: [0],
      exclude: [],
      attachment: null,
      wantsCredProps: false,
      timeout: null,
    });
  });
});

describe('the passkey wrap: signing in', () => {
  it('sends the allowed passkeys and answers with a real assertion', async () => {
    const tab = page({ reply: () => ASSERTED });

    const credential = shapedOf({ value: await tab.credentials.get(GET_OPTIONS) });

    expect(tab.get).not.toHaveBeenCalled();
    expect(tab.sent()).toEqual([
      {
        kind: 'get',
        ask: 1,
        options: {
          challenge: 'c2lnbg',
          rpId: 'harborline.test',
          allow: [{ id: 'b2xk', transports: ['internal'] }],
          timeout: null,
        },
      },
    ]);
    expect(credential).toBeInstanceOf(tab.PublicKeyCredential);
    expect(credential.response).toBeInstanceOf(tab.AuthenticatorAssertionResponse);
    expect(textOf({ buffer: credential.response.signature })).toBe('sig');
    expect(textOf({ buffer: credential.response.userHandle })).toBe('dana');
    expect(textOf({ buffer: credential.response.authenticatorData })).toBe('auth');
    expect(plain(credential.getClientExtensionResults())).toEqual({});
    expect(plain(credential.toJSON())).toMatchObject({
      id: 'aWQtb25l',
      response: { signature: 'c2ln', userHandle: 'ZGFuYQ' },
    });
  });

  it('gives each request its own number', async () => {
    const tab = page({ reply: () => ASSERTED });

    await tab.credentials.get(GET_OPTIONS);
    await tab.credentials.get(GET_OPTIONS);

    expect(tab.sent().map((message) => message.ask)).toEqual([1, 2]);
  });
});

describe('the passkey wrap: refusals', () => {
  it.each([
    ['NotAllowedError', 'NotAllowedError'],
    ['InvalidStateError', 'InvalidStateError'],
    ['SecurityError', 'SecurityError'],
    ['NotSupportedError', 'NotSupportedError'],
    ['SomethingElse', 'NotAllowedError'],
  ])('turns the host answer %s into the standard error %s', async (answered, expected) => {
    const tab = page({ reply: () => ({ error: answered }) });

    const { error } = await settle({ promise: tab.credentials.get(GET_OPTIONS) });

    expect(error).toBeInstanceOf(DOMException);
    expect(error).toMatchObject({ name: expected });
    expect(tab.get).not.toHaveBeenCalled();
  });

  it('turns a type refusal into a TypeError', async () => {
    const tab = page({ reply: () => ({ error: 'TypeError' }) });

    const { error } = await settle({ promise: tab.credentials.create(CREATE_OPTIONS) });

    expect(error).toBeInstanceOf(TypeError);
  });

  it.each([
    ['a host that refuses the message', () => Promise.reject(new Error('refused'))],
    ['an answer with nothing in it', () => ({})],
    ['an answer that is not an object', () => 7],
    ['an answer for the other request', () => CREATED],
  ])('is the normal cancel for %s', async (_name, reply) => {
    const tab = page({ reply });

    const { error } = await settle({ promise: tab.credentials.get(GET_OPTIONS) });

    expect(error).toMatchObject({ name: 'NotAllowedError' });
  });
});

describe('the passkey wrap: abort', () => {
  it('rejects with the reason and sends nothing when the signal is already aborted', async () => {
    const tab = page();
    const controller = new AbortController();
    controller.abort(new Error('left the page'));

    const { error } = await settle({
      promise: tab.credentials.get({ ...GET_OPTIONS, signal: controller.signal }),
    });

    expect(error).toMatchObject({ message: 'left the page' });
    expect(tab.postMessage).not.toHaveBeenCalled();
  });

  it('tells the host to end the request it aborted', async () => {
    const waiting = new Promise<unknown>(() => undefined);
    const tab = page({ reply: (message) => (message.kind === 'abort' ? null : waiting) });
    const controller = new AbortController();

    const pending = settle({
      promise: tab.credentials.get({ ...GET_OPTIONS, signal: controller.signal }),
    });
    await vi.waitFor(() => expect(tab.postMessage).toHaveBeenCalledTimes(1));
    controller.abort();
    const { error } = await pending;

    expect(error).toMatchObject({ name: 'AbortError' });
    await vi.waitFor(() =>
      expect(tab.sent()).toEqual([
        expect.objectContaining({ kind: 'get', ask: 1 }),
        { kind: 'abort', ask: 1 },
      ]),
    );
  });

  it('ignores an abort that comes after the answer', async () => {
    const tab = page({ reply: () => ASSERTED });
    const controller = new AbortController();

    await tab.credentials.get({ ...GET_OPTIONS, signal: controller.signal });
    controller.abort();
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(tab.sent().map((message) => message.kind)).toEqual(['get']);
  });
});

describe('the passkey wrap: the quiet autofill offer', () => {
  it('stays quiet and waits for its abort', async () => {
    const tab = page();
    const controller = new AbortController();
    const seen = vi.fn();

    const pending = settle({
      promise: tab.credentials.get({
        ...GET_OPTIONS,
        mediation: 'conditional',
        signal: controller.signal,
      }),
    });
    void pending.then(seen);
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(seen).not.toHaveBeenCalled();
    expect(tab.postMessage).not.toHaveBeenCalled();
    expect(tab.get).not.toHaveBeenCalled();

    controller.abort();
    const { error } = await pending;

    expect(error).toMatchObject({ name: 'AbortError' });
    expect(tab.postMessage).not.toHaveBeenCalled();
  });

  it('refuses a quiet create at once and sends nothing', async () => {
    const tab = page();

    const { error } = await settle({
      promise: tab.credentials.create({ ...CREATE_OPTIONS, mediation: 'conditional' }),
    });

    expect(error).toMatchObject({ name: 'NotAllowedError' });
    expect(tab.postMessage).not.toHaveBeenCalled();
    expect(tab.create).not.toHaveBeenCalled();
  });
});

describe('the passkey wrap: everything else stays as it was', () => {
  it.each([
    ['a password request', { password: true }],
    ['a request with no options', undefined],
    ['a request with empty options', {}],
    ['options that throw on read', THROWING_OPTIONS],
    ['a passkey request with no challenge', { publicKey: { rpId: 'harborline.test' } }],
    ['a passkey request whose challenge is text', { publicKey: { challenge: 'text' } }],
  ])('runs the engine request unchanged for %s', (_name, options) => {
    const tab = page();

    const result = tab.credentials.get(options);

    expect(result).toBe(tab.answer);
    expect(tab.get.mock.calls[0]?.[0]).toBe(options);
    expect(tab.get.mock.contexts[0]).toBe(tab.credentials);
    expect(tab.postMessage).not.toHaveBeenCalled();
  });

  it('runs the engine create unchanged for options with no user', () => {
    const tab = page();
    const options = { publicKey: { challenge: new Uint8Array(8), rp: { name: 'Harborline' } } };

    const result = tab.credentials.create(options);

    expect(result).toBe(tab.answer);
    expect(tab.postMessage).not.toHaveBeenCalled();
  });

  it('leaves a page with no passkey API untouched', () => {
    const tab = page({ hasPasskeyApi: false });

    expect(tab.credentials.get).toBe(tab.get);
    expect(tab.credentials.create).toBe(tab.create);
  });
});

describe('the passkey wrap: a host that is not there yet', () => {
  it('reaches a handler that arrives just after the request', async () => {
    vi.useFakeTimers();
    const tab = page({ bridge: 'missing', reply: () => ASSERTED });

    const pending = tab.credentials.get(GET_OPTIONS);
    tab.attachHandler();
    await vi.advanceTimersByTimeAsync(100);
    const credential = shapedOf({ value: await pending });

    expect(credential.id).toBe('aWQtb25l');
    expect(tab.get).not.toHaveBeenCalled();
  });

  it.each(['missing', 'throwing'] as const)(
    'runs the engine request after two seconds with a %s host',
    async (bridge) => {
      vi.useFakeTimers();
      const tab = page({ bridge });

      const pending = tab.credentials.get(GET_OPTIONS);
      await vi.advanceTimersByTimeAsync(1_900);
      expect(tab.get).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(200);

      expect(await pending).toBe('from the engine');
      expect(tab.get.mock.calls[0]?.[0]).toBe(GET_OPTIONS);
      expect(tab.postMessage).not.toHaveBeenCalled();
    },
  );
});

describe('the passkey wrap: what the page is told it can do', () => {
  it('says a touch works only when the host says so', async () => {
    const yes = page({ reply: () => true });
    const no = page({ reply: () => false });
    const refused = page({ reply: () => Promise.reject(new Error('refused')) });

    expect(await yes.statics.isUserVerifyingPlatformAuthenticatorAvailable()).toBe(true);
    expect(yes.sent()).toEqual([{ kind: 'offered' }]);
    expect(await no.statics.isUserVerifyingPlatformAuthenticatorAvailable()).toBe(false);
    expect(await refused.statics.isUserVerifyingPlatformAuthenticatorAvailable()).toBe(false);
  });

  it('says no touch works when no host answers', async () => {
    vi.useFakeTimers();
    const tab = page({ bridge: 'missing' });

    const pending = tab.statics.isUserVerifyingPlatformAuthenticatorAvailable();
    await vi.advanceTimersByTimeAsync(2_100);

    expect(await pending).toBe(false);
  });

  it('never offers the quiet autofill list', async () => {
    const tab = page({ reply: () => true });

    expect(await tab.statics.isConditionalMediationAvailable()).toBe(false);
    expect(tab.postMessage).not.toHaveBeenCalled();
  });

  it('answers the capability list with its own facts and none of the engine', async () => {
    const tab = page({
      reply: () => true,
      knownCapabilities: {
        conditionalGet: true,
        conditionalMediation: true,
        hybridTransport: true,
        userVerifyingPlatformAuthenticator: false,
        relatedOrigins: true,
        signalAllAcceptedCredentials: true,
        signalCurrentUserDetails: true,
        signalUnknownCredential: true,
        'extension:prf': true,
        'extension:largeBlob': true,
      },
    });

    const capabilities = await tab.statics.getClientCapabilities?.();

    expect(plain(capabilities)).toEqual({
      conditionalCreate: false,
      conditionalGet: false,
      conditionalMediation: false,
      hybridTransport: false,
      passkeyPlatformAuthenticator: true,
      userVerifyingPlatformAuthenticator: true,
      relatedOrigins: false,
      signalAllAcceptedCredentials: false,
      signalCurrentUserDetails: false,
      signalUnknownCredential: false,
      'extension:credProps': true,
      'extension:prf': false,
      'extension:largeBlob': false,
    });
  });

  it('claims nothing in the capability list when the Mac cannot verify', async () => {
    const tab = page({
      reply: () => false,
      knownCapabilities: { relatedOrigins: true, passkeyPlatformAuthenticator: true },
    });

    const capabilities = await tab.statics.getClientCapabilities?.();

    expect(Object.values(plain(capabilities) ?? { none: true })).toEqual(
      Object.keys(capabilities ?? {}).map(() => false),
    );
  });

  it('adds no capability list to an engine that has none', () => {
    const tab = page();

    expect(tab.statics.getClientCapabilities).toBeUndefined();
  });
});
