// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { runInNewContext } from 'vm';
import { describe, expect, it } from 'vitest';

const SCRIPT = readFileSync(
  join(__dirname, '..', '..', '..', 'src-tauri', 'src', 'browser', 'passkey.js'),
  'utf8',
);

type PageParams = {
  readonly answer: unknown;
};

type ReadParams = {
  readonly home: object;
  readonly key: string;
  readonly on: unknown;
};

type MemberParams = {
  readonly home: object;
  readonly key: string;
};

type TextParams = {
  readonly text: string;
};

type BufferParams = {
  readonly buffer: unknown;
};

type Callable = (this: unknown) => unknown;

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

const bytes = ({ text }: TextParams): Uint8Array => new TextEncoder().encode(text);

const textOf = ({ buffer }: BufferParams): string => {
  if (!(buffer instanceof ArrayBuffer)) {
    throw new Error('Not a buffer.');
  }
  return new TextDecoder().decode(new Uint8Array(buffer));
};

const CREATE_OPTIONS = {
  publicKey: {
    challenge: bytes({ text: 'make' }),
    rp: { id: 'harborline.test', name: 'Harborline' },
    user: { id: bytes({ text: 'dana' }), name: 'dana@harborline.test' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
  },
};

const GET_OPTIONS = {
  publicKey: { challenge: bytes({ text: 'sign' }), rpId: 'harborline.test' },
};

const illegal = (): never => {
  throw new TypeError('Illegal invocation');
};

const isCallable = (value: unknown): value is Callable => typeof value === 'function';

const getterOf = ({ home, key }: MemberParams): Callable => {
  const getter: unknown = Object.getOwnPropertyDescriptor(home, key)?.get;
  if (!isCallable(getter)) {
    throw new Error(`No getter named ${key}.`);
  }
  return getter;
};

const methodOf = ({ home, key }: MemberParams): Callable => {
  const method: unknown = Object.getOwnPropertyDescriptor(home, key)?.value;
  if (!isCallable(method)) {
    throw new Error(`No method named ${key}.`);
  }
  return method;
};

const read = ({ home, key, on }: ReadParams): unknown => getterOf({ home, key }).call(on);

const call = ({ home, key, on }: ReadParams): unknown => methodOf({ home, key }).call(on);

const page = ({ answer }: PageParams) => {
  class Credential {
    get id(): string {
      return illegal();
    }
    get type(): string {
      return illegal();
    }
  }
  class PublicKeyCredential extends Credential {
    get rawId(): ArrayBuffer {
      return illegal();
    }
    get response(): object {
      return illegal();
    }
    get authenticatorAttachment(): string {
      return illegal();
    }
    toJSON(): object {
      return illegal();
    }
    getClientExtensionResults(): object {
      return illegal();
    }
    static isUserVerifyingPlatformAuthenticatorAvailable(): Promise<boolean> {
      return Promise.resolve(false);
    }
    static isConditionalMediationAvailable(): Promise<boolean> {
      return Promise.resolve(true);
    }
    static getClientCapabilities(): Promise<Record<string, boolean>> {
      return Promise.resolve({});
    }
  }
  class AuthenticatorResponse {
    get clientDataJSON(): ArrayBuffer {
      return illegal();
    }
  }
  class AuthenticatorAttestationResponse extends AuthenticatorResponse {
    get attestationObject(): ArrayBuffer {
      return illegal();
    }
    getTransports(): ReadonlyArray<string> {
      return illegal();
    }
    getPublicKeyAlgorithm(): number {
      return illegal();
    }
  }
  class AuthenticatorAssertionResponse extends AuthenticatorResponse {
    get signature(): ArrayBuffer {
      return illegal();
    }
    get userHandle(): ArrayBuffer {
      return illegal();
    }
  }
  class CredentialsContainer {
    get(): Promise<unknown> {
      return Promise.resolve('from the engine');
    }
    create(): Promise<unknown> {
      return Promise.resolve('from the engine');
    }
  }
  const credentials: {
    get: (options?: unknown) => Promise<unknown>;
    create: (options?: unknown) => Promise<unknown>;
  } = new CredentialsContainer();
  const engineGet = methodOf({ home: CredentialsContainer.prototype, key: 'get' });
  const window = {
    PublicKeyCredential,
    AuthenticatorAttestationResponse,
    AuthenticatorAssertionResponse,
    webkit: {
      messageHandlers: {
        goodboyPasskey: { postMessage: () => Promise.resolve(JSON.stringify(answer)) },
      },
    },
  };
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
  return {
    credentials,
    engineGet,
    Credential,
    PublicKeyCredential,
    AuthenticatorResponse,
    AuthenticatorAttestationResponse,
    AuthenticatorAssertionResponse,
    CredentialsContainer,
  };
};

describe('the passkey wrap: the shape a page can inspect', () => {
  it('keeps get and create where the engine has them, with its names and lengths', () => {
    const tab = page({ answer: CREATED });
    const home = tab.CredentialsContainer.prototype;

    expect(Object.keys(tab.credentials)).toEqual([]);
    expect(Object.getOwnPropertyNames(tab.credentials)).toEqual([]);
    for (const key of ['get', 'create']) {
      const wrapped = methodOf({ home, key });
      expect(wrapped.name).toBe(key);
      expect(wrapped.length).toBe(0);
      expect('prototype' in wrapped).toBe(false);
    }
    expect(methodOf({ home, key: 'get' })).not.toBe(tab.engineGet);
    expect(Object.getOwnPropertyDescriptor(home, 'get')).toMatchObject({
      enumerable: false,
      writable: true,
      configurable: true,
    });
  });

  it('names what it says the Mac can do like the engine does', () => {
    const tab = page({ answer: true });

    for (const key of [
      'isUserVerifyingPlatformAuthenticatorAvailable',
      'isConditionalMediationAvailable',
      'getClientCapabilities',
    ]) {
      const wrapped = methodOf({ home: tab.PublicKeyCredential, key });
      expect(wrapped.name).toBe(key);
      expect(wrapped.length).toBe(0);
      expect('prototype' in wrapped).toBe(false);
    }
  });

  it('still runs the engine request through the prototype for a call that is not a passkey', async () => {
    const tab = page({ answer: CREATED });

    expect(await tab.credentials.get({ password: true })).toBe('from the engine');
    expect(await tab.credentials.create()).toBe('from the engine');
  });

  it('leaves every prototype as it was until a credential is made', () => {
    const tab = page({ answer: CREATED });
    const before = getterOf({ home: tab.Credential.prototype, key: 'id' });

    expect(() => before.call({})).toThrow(TypeError);
    expect(getterOf({ home: tab.Credential.prototype, key: 'id' })).toBe(before);
  });

  it('answers for a new credential through the prototype, as the engine would', async () => {
    const tab = page({ answer: CREATED });
    const made = await tab.credentials.create(CREATE_OPTIONS);
    const keyHome = tab.PublicKeyCredential.prototype;

    expect(made).toBeInstanceOf(tab.PublicKeyCredential);
    expect(read({ home: tab.Credential.prototype, key: 'id', on: made })).toBe('aWQtb25l');
    expect(read({ home: tab.Credential.prototype, key: 'type', on: made })).toBe('public-key');
    expect(textOf({ buffer: read({ home: keyHome, key: 'rawId', on: made }) })).toBe('id-one');
    expect(read({ home: keyHome, key: 'authenticatorAttachment', on: made })).toBe('platform');
    expect(call({ home: keyHome, key: 'toJSON', on: made })).toMatchObject({
      id: 'aWQtb25l',
      response: { attestationObject: 'YXR0ZXN0', transports: ['internal'] },
    });
    expect(call({ home: keyHome, key: 'getClientExtensionResults', on: made })).toEqual({
      credProps: { rk: true },
    });
    const response = read({ home: keyHome, key: 'response', on: made });
    const attested = tab.AuthenticatorAttestationResponse.prototype;
    expect(response).toBeInstanceOf(tab.AuthenticatorAttestationResponse);
    expect(
      textOf({
        buffer: read({
          home: tab.AuthenticatorResponse.prototype,
          key: 'clientDataJSON',
          on: response,
        }),
      }),
    ).toBe('client');
    expect(
      textOf({ buffer: read({ home: attested, key: 'attestationObject', on: response }) }),
    ).toBe('attest');
    expect(call({ home: attested, key: 'getTransports', on: response })).toEqual(['internal']);
    expect(call({ home: attested, key: 'getPublicKeyAlgorithm', on: response })).toBe(-7);
  });

  it('answers for a sign-in through the prototype too', async () => {
    const tab = page({ answer: ASSERTED });
    const signed = await tab.credentials.get(GET_OPTIONS);
    const response = read({ home: tab.PublicKeyCredential.prototype, key: 'response', on: signed });
    const asserted = tab.AuthenticatorAssertionResponse.prototype;

    expect(textOf({ buffer: read({ home: asserted, key: 'signature', on: response }) })).toBe(
      'sig',
    );
    expect(textOf({ buffer: read({ home: asserted, key: 'userHandle', on: response }) })).toBe(
      'dana',
    );
    expect(
      call({ home: tab.PublicKeyCredential.prototype, key: 'toJSON', on: signed }),
    ).toMatchObject({ response: { signature: 'c2ln' } });
  });

  it('keeps the engine refusal for an object that is not one of ours', async () => {
    const tab = page({ answer: CREATED });
    const made = await tab.credentials.create(CREATE_OPTIONS);
    await tab.credentials.create(CREATE_OPTIONS);
    const keyHome = tab.PublicKeyCredential.prototype;

    expect(() => read({ home: tab.Credential.prototype, key: 'id', on: {} })).toThrow(TypeError);
    expect(() => read({ home: keyHome, key: 'rawId', on: null })).toThrow(TypeError);
    expect(() => call({ home: keyHome, key: 'toJSON', on: {} })).toThrow(TypeError);
    expect(() => read({ home: keyHome, key: 'response', on: 'text' })).toThrow(TypeError);
    expect(read({ home: tab.Credential.prototype, key: 'id', on: made })).toBe('aWQtb25l');
    expect(getterOf({ home: tab.Credential.prototype, key: 'id' }).name).toBe('get id');
  });
});
