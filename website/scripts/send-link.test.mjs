import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { readTrackEvent } from '../src/lib/readTrackEvent.ts';
import { sendLink } from '../src/lib/sendLink.ts';
import { SITE } from '../src/lib/site.ts';
import { trackAttributes } from '../src/lib/trackAttributes.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const SPEC = JSON.parse(readFileSync(join(HERE, '..', 'src', 'lib', 'trackEvents.json'), 'utf8'));
const TITLE = 'Goodboy';
const CAMPAIGN = '/?utm_source=phone&utm_medium=share&utm_campaign=send_to_computer';
const LINK = `${SITE.origin}${CAMPAIGN}`;

const recorder = ({ outcome }) => {
  const calls = [];
  const run = async (value) => {
    calls.push(value);
    if (outcome !== 'ok') {
      throw outcome;
    }
  };
  return { calls, run };
};

const abortError = () =>
  Object.assign(new Error('The share was cancelled'), { name: 'AbortError' });

describe('the send to computer link', () => {
  it('opens the home page from SITE.origin with the phone share campaign', () => {
    const source = readFileSync(join(HERE, '..', 'src', 'lib', 'SEND_TO_COMPUTER_URL.ts'), 'utf8');
    assert.ok(source.includes('`${SITE.origin}' + CAMPAIGN + '`'));
    assert.equal(LINK, 'https://goodboy-ai.dev' + CAMPAIGN);
  });
});

describe('sendLink', () => {
  it('shares the title and the link when the share sheet exists, and copies nothing', async () => {
    const share = recorder({ outcome: 'ok' });
    const copy = recorder({ outcome: 'ok' });
    const result = await sendLink({
      title: TITLE,
      url: LINK,
      share: share.run,
      writeText: copy.run,
    });
    assert.equal(result, 'shared');
    assert.deepEqual(share.calls, [{ title: TITLE, url: LINK }]);
    assert.deepEqual(copy.calls, []);
  });

  it('copies the link when there is no share sheet', async () => {
    const copy = recorder({ outcome: 'ok' });
    const result = await sendLink({
      title: TITLE,
      url: LINK,
      share: undefined,
      writeText: copy.run,
    });
    assert.equal(result, 'copied');
    assert.deepEqual(copy.calls, [LINK]);
  });

  it('reports a cancelled share and does not fall back to the clipboard', async () => {
    const share = recorder({ outcome: abortError() });
    const copy = recorder({ outcome: 'ok' });
    const result = await sendLink({
      title: TITLE,
      url: LINK,
      share: share.run,
      writeText: copy.run,
    });
    assert.equal(result, 'cancelled');
    assert.deepEqual(copy.calls, []);
  });

  it('falls back to the clipboard when the share sheet fails for another reason', async () => {
    const share = recorder({ outcome: new Error('not allowed') });
    const copy = recorder({ outcome: 'ok' });
    const result = await sendLink({
      title: TITLE,
      url: LINK,
      share: share.run,
      writeText: copy.run,
    });
    assert.equal(result, 'copied');
    assert.deepEqual(copy.calls, [LINK]);
  });

  it('reports a failed copy', async () => {
    const copy = recorder({ outcome: new Error('denied') });
    const result = await sendLink({
      title: TITLE,
      url: LINK,
      share: undefined,
      writeText: copy.run,
    });
    assert.equal(result, 'failed');
  });

  it('reports a failure when neither the share sheet nor the clipboard exists', async () => {
    const result = await sendLink({
      title: TITLE,
      url: LINK,
      share: undefined,
      writeText: undefined,
    });
    assert.equal(result, 'failed');
  });
});

describe('the send to computer event', () => {
  it('reads back from the hero and the install section', () => {
    ['hero', 'install'].forEach((location) => {
      const attributes = trackAttributes({
        event: 'send_to_computer',
        params: { cta_location: location },
      });
      assert.deepEqual(attributes, {
        'data-track': 'send_to_computer',
        'data-track-cta-location': location,
      });
      assert.deepEqual(readTrackEvent({ attributes, spec: SPEC }), {
        event: 'send_to_computer',
        params: { cta_location: location },
      });
    });
  });

  it('drops a location outside the spec', () => {
    const attributes = trackAttributes({
      event: 'send_to_computer',
      params: { cta_location: 'footer' },
    });
    assert.equal(readTrackEvent({ attributes, spec: SPEC }), null);
  });
});
