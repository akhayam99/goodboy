(() => {
  const credentials = navigator.credentials;
  const Credential = window.PublicKeyCredential;
  if (credentials == null || typeof Credential !== 'function') {
    return;
  }
  const RETRIES = 20;
  const RETRY_MS = 100;
  const NO_BRIDGE = Symbol('no-bridge');
  const REFUSED = { error: 'NotAllowedError' };
  const ES256 = -7;
  const WORDS = {
    NotAllowedError: 'The operation either timed out or was not allowed.',
    InvalidStateError: 'A passkey for this account already exists on this device.',
    SecurityError: 'The relying party ID is not allowed for this page.',
    NotSupportedError: 'No supported algorithm was offered.',
    TypeError: 'The passkey options are not valid.',
  };
  let asks = 0;

  const handlerOf = () => {
    try {
      const handlers = window.webkit == null ? null : window.webkit.messageHandlers;
      return handlers == null ? null : handlers.goodboyPasskey;
    } catch {
      return null;
    }
  };

  const bridge = () =>
    new Promise((resolve) => {
      const look = (attempt) => {
        const handler = handlerOf();
        if (handler != null || attempt >= RETRIES) {
          resolve(handler ?? null);
          return;
        }
        setTimeout(() => look(attempt + 1), RETRY_MS);
      };
      look(0);
    });

  const send = async (message) => {
    const handler = await bridge();
    if (handler == null) {
      return NO_BRIDGE;
    }
    try {
      return JSON.parse(await handler.postMessage(JSON.stringify(message)));
    } catch {
      return REFUSED;
    }
  };

  const bytesOf = (source) => {
    if (source instanceof ArrayBuffer) {
      return new Uint8Array(source);
    }
    if (ArrayBuffer.isView(source)) {
      return new Uint8Array(source.buffer, source.byteOffset, source.byteLength);
    }
    throw new TypeError(WORDS.TypeError);
  };

  const toB64 = (source) => {
    let text = '';
    for (const byte of bytesOf(source)) {
      text += String.fromCharCode(byte);
    }
    return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  };

  const fromB64 = (text) => {
    const raw = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = new Uint8Array(raw.length);
    for (let index = 0; index < raw.length; index += 1) {
      bytes[index] = raw.charCodeAt(index);
    }
    return bytes.buffer;
  };

  const listOf = (value) => (value == null ? [] : Array.from(value));

  const descriptorsOf = (value) =>
    listOf(value)
      .filter((item) => item.type === 'public-key')
      .map((item) => ({ id: toB64(item.id), transports: listOf(item.transports).map(String) }));

  const timeoutOf = (publicKey) =>
    typeof publicKey.timeout === 'number' ? publicKey.timeout : null;

  const textOf = (value) => (value == null ? null : String(value));

  const createOptionsOf = (publicKey) => {
    const offered = listOf(publicKey.pubKeyCredParams);
    const algorithms = offered
      .filter((param) => param.type === 'public-key')
      .map((param) => Number(param.alg));
    const selection = publicKey.authenticatorSelection;
    const extensions = publicKey.extensions;
    return {
      challenge: toB64(publicKey.challenge),
      rpId: textOf(publicKey.rp.id),
      userId: toB64(publicKey.user.id),
      userName: String(publicKey.user.name ?? publicKey.user.displayName ?? ''),
      algorithms: offered.length > 0 && algorithms.length === 0 ? [0] : algorithms,
      exclude: descriptorsOf(publicKey.excludeCredentials).map((item) => item.id),
      attachment: selection == null ? null : textOf(selection.authenticatorAttachment),
      wantsCredProps: extensions != null && extensions.credProps === true,
      timeout: timeoutOf(publicKey),
    };
  };

  const getOptionsOf = (publicKey) => ({
    challenge: toB64(publicKey.challenge),
    rpId: textOf(publicKey.rpId),
    allow: descriptorsOf(publicKey.allowCredentials),
    timeout: timeoutOf(publicKey),
  });

  const planOf = (kind, options) => {
    if (options == null || options.publicKey == null) {
      return null;
    }
    const publicKey = options.publicKey;
    return {
      isConditional: options.mediation === 'conditional',
      signal: options.signal ?? null,
      options: kind === 'create' ? createOptionsOf(publicKey) : getOptionsOf(publicKey),
    };
  };

  const errorOf = (name) => {
    const words = WORDS[name] ?? WORDS.NotAllowedError;
    if (name === 'TypeError') {
      return new TypeError(words);
    }
    return new DOMException(words, WORDS[name] == null ? 'NotAllowedError' : name);
  };

  const abortOf = (signal) =>
    signal.reason === undefined
      ? new DOMException('The operation was aborted.', 'AbortError')
      : signal.reason;

  const shaped = ({ proto, fields, methods }) => {
    const value = Object.create(proto);
    for (const [key, field] of Object.entries(fields)) {
      Object.defineProperty(value, key, { value: field, enumerable: true });
    }
    for (const [key, method] of Object.entries(methods)) {
      Object.defineProperty(value, key, { value: method });
    }
    return value;
  };

  const credentialOf = ({ id, extensions, response, json }) =>
    shaped({
      proto: Credential.prototype,
      fields: {
        id,
        rawId: fromB64(id),
        type: 'public-key',
        authenticatorAttachment: 'platform',
        response,
      },
      methods: {
        getClientExtensionResults: () => ({ ...extensions }),
        toJSON: () => ({
          id,
          rawId: id,
          type: 'public-key',
          authenticatorAttachment: 'platform',
          clientExtensionResults: { ...extensions },
          response: json,
        }),
      },
    });

  const createdOf = (created) =>
    credentialOf({
      id: created.credentialId,
      extensions: created.hasCredProps === true ? { credProps: { rk: true } } : {},
      response: shaped({
        proto: window.AuthenticatorAttestationResponse.prototype,
        fields: {
          clientDataJSON: fromB64(created.clientDataJSON),
          attestationObject: fromB64(created.attestationObject),
        },
        methods: {
          getTransports: () => ['internal'],
          getAuthenticatorData: () => fromB64(created.authenticatorData),
          getPublicKey: () => fromB64(created.publicKey),
          getPublicKeyAlgorithm: () => ES256,
        },
      }),
      json: {
        clientDataJSON: created.clientDataJSON,
        attestationObject: created.attestationObject,
        authenticatorData: created.authenticatorData,
        publicKey: created.publicKey,
        publicKeyAlgorithm: ES256,
        transports: ['internal'],
      },
    });

  const assertedOf = (asserted) =>
    credentialOf({
      id: asserted.credentialId,
      extensions: {},
      response: shaped({
        proto: window.AuthenticatorAssertionResponse.prototype,
        fields: {
          clientDataJSON: fromB64(asserted.clientDataJSON),
          authenticatorData: fromB64(asserted.authenticatorData),
          signature: fromB64(asserted.signature),
          userHandle: fromB64(asserted.userHandle),
        },
        methods: {},
      }),
      json: {
        clientDataJSON: asserted.clientDataJSON,
        authenticatorData: asserted.authenticatorData,
        signature: asserted.signature,
        userHandle: asserted.userHandle,
      },
    });

  const untilAborted = ({ signal, onAbort }) =>
    new Promise((_resolve, reject) => {
      if (signal == null) {
        return;
      }
      signal.addEventListener(
        'abort',
        () => {
          onAbort();
          reject(abortOf(signal));
        },
        { once: true },
      );
    });

  const quiet = ({ kind, signal }) => {
    if (kind === 'create') {
      return Promise.reject(errorOf('NotAllowedError'));
    }
    if (signal != null && signal.aborted) {
      return Promise.reject(abortOf(signal));
    }
    return untilAborted({ signal, onAbort: () => undefined });
  };

  const ask = async ({ kind, plan, fallback }) => {
    const signal = plan.signal;
    if (signal != null && signal.aborted) {
      throw abortOf(signal);
    }
    asks += 1;
    const id = asks;
    let isAnswered = false;
    const aborted = untilAborted({
      signal,
      onAbort: () => {
        if (!isAnswered) {
          void send({ kind: 'abort', ask: id });
        }
      },
    });
    aborted.catch(() => undefined);
    const answer = await Promise.race([send({ kind, ask: id, options: plan.options }), aborted]);
    isAnswered = true;
    if (answer === NO_BRIDGE) {
      return fallback();
    }
    if (answer == null || typeof answer !== 'object') {
      throw errorOf('NotAllowedError');
    }
    if (kind === 'create' && answer.created != null) {
      return createdOf(answer.created);
    }
    if (kind === 'get' && answer.asserted != null) {
      return assertedOf(answer.asserted);
    }
    throw errorOf(answer.error);
  };

  for (const kind of ['get', 'create']) {
    const original = credentials[kind];
    if (typeof original !== 'function') {
      continue;
    }
    credentials[kind] = function (options) {
      let plan = null;
      try {
        plan = planOf(kind, options);
      } catch {
        plan = null;
      }
      if (plan == null) {
        return original.apply(this, arguments);
      }
      if (plan.isConditional) {
        return quiet({ kind, signal: plan.signal });
      }
      return ask({ kind, plan, fallback: () => original.apply(this, arguments) });
    };
  }

  const isOffered = async () => (await send({ kind: 'offered' })) === true;

  Credential.isUserVerifyingPlatformAuthenticatorAvailable = () => isOffered();
  Credential.isConditionalMediationAvailable = () => Promise.resolve(false);

  const capabilities = Credential.getClientCapabilities;
  if (typeof capabilities === 'function') {
    Credential.getClientCapabilities = async () => {
      let known = {};
      try {
        known = { ...(await capabilities.call(Credential)) };
      } catch {
        known = {};
      }
      const can = await isOffered();
      return {
        ...known,
        conditionalCreate: false,
        conditionalGet: false,
        hybridTransport: false,
        passkeyPlatformAuthenticator: can,
        userVerifyingPlatformAuthenticator: can,
      };
    };
  }
})();
