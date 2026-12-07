// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import {
  PROVIDER_LIFECYCLE_COMMANDS,
  PROVIDER_CONNECT_CAPABILITIES,
} from '@goodboy/core/providers';
import type { ProviderActionCommand } from '@goodboy/types';
import { describe, expect, it } from 'vitest';

const RUST_TABLE = readFileSync(
  join(__dirname, '..', '..', '..', 'src-tauri', 'src', 'provider_commands.rs'),
  'utf8',
);

const asRustLiteral = (command: string): string => `"${command.replaceAll('"', '\\"')}"`;

type ListedParams = {
  readonly command: ProviderActionCommand | undefined;
};

const listedOf = ({ command }: ListedParams): ReadonlyArray<string> => {
  if (command === undefined) {
    return [];
  }
  if (typeof command === 'string') {
    return [command];
  }
  return Object.values(command).filter((value): value is string => value !== null);
};

const commandsOf = (): ReadonlyArray<string> => {
  const found: string[] = [];
  for (const entry of Object.values(PROVIDER_LIFECYCLE_COMMANDS)) {
    if (entry === undefined) {
      continue;
    }
    found.push(...listedOf({ command: entry.install }));
    found.push(...listedOf({ command: entry.update }));
    found.push(...listedOf({ command: entry.login }));
    found.push(...listedOf({ command: entry.logout }));
  }
  return found;
};

describe('provider command table parity', () => {
  it('lists every lifecycle command the app shows in the Rust table', () => {
    for (const command of commandsOf()) {
      expect(RUST_TABLE, command).toContain(asRustLiteral(command));
    }
  });

  it('allows only the env names the connect capabilities send', () => {
    const sent = new Set<string>();
    for (const capability of Object.values(PROVIDER_CONNECT_CAPABILITIES)) {
      for (const key of Object.keys(capability?.loginEnv ?? {})) {
        sent.add(key);
      }
    }
    for (const key of sent) {
      expect(RUST_TABLE, key).toContain(`"${key}"`);
    }
  });
});
