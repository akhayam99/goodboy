import { describe, expect, it } from 'vitest';
import { parseAutoBlock } from './autoBlock';
import { AUTO_MAX_RUNNING_CHILDREN } from './limits';
import { parseDelegateSpec } from './delegateSpec';
import { AUTO_DELEGATE_EXAMPLE, AUTO_SYSTEM_PROMPT, buildAutoSystemPrompt } from './prompt';

describe('the delegate rules and the model', () => {
  it('asks for a difficulty and no model per child', () => {
    const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true });

    expect(prompt).toContain('a difficulty and a done-when line');
    expect(prompt).toContain('light, standard or heavy');
    expect(prompt).toContain('never write a provider, a model, an effort or a model reason');
    expect(prompt).not.toContain("Pick each child's model from the models list");
    expect(prompt).not.toContain('copy "provider"');
  });

  it('gives a difficulty and no model on the delegate example', () => {
    const delegate = parseAutoBlock({ text: AUTO_DELEGATE_EXAMPLE });
    if (delegate.kind !== 'block' || delegate.block.action !== 'delegate') {
      throw new Error('expected a delegate block');
    }
    const spec = parseDelegateSpec({ text: delegate.block.spec });

    expect(spec.kind).toBe('ok');
    if (spec.kind === 'ok') {
      expect(spec.children[0]).toMatchObject({ difficulty: 'light' });
      expect(spec.children[0]?.provider).toBeNull();
      expect(spec.children[0]?.model).toBeNull();
      expect(spec.children[0]?.effort).toBeNull();
    }
    expect(AUTO_DELEGATE_EXAMPLE).not.toContain('"modelReason":');
  });

  it('carries the flow rules of the orchestrator and the one line of a decide turn', () => {
    const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true });

    expect(prompt).toContain('FLOW RULES');
    expect(prompt).toContain('soft cap');
    expect(prompt).toContain('A located fix');
    expect(prompt).toContain('Never reopen work a finished agent already covers');
    expect(prompt).toContain('One review or test pass per implementation');
    expect(prompt).toContain('You hear back once per step');
    expect(prompt).toContain('is one line of at most 120 characters');
  });

  it('says every message is whole and keeps no earlier turn', () => {
    const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true });

    expect(prompt).toContain('the last three exchanges with the user');
    expect(prompt).toContain('you keep no earlier turn');
  });
});

describe('the block examples', () => {
  it('parse as real blocks, the delegate one with a spec the admission accepts', () => {
    const delegate = parseAutoBlock({ text: AUTO_DELEGATE_EXAMPLE });

    expect(delegate.kind).toBe('block');
    if (delegate.kind !== 'block' || delegate.block.action !== 'delegate') {
      throw new Error('expected a delegate block');
    }
    expect(parseDelegateSpec({ text: delegate.block.spec }).kind).toBe('ok');
  });
});

describe('buildAutoSystemPrompt', () => {
  it('says the agent is the Lead and never edits', () => {
    const prompt = buildAutoSystemPrompt({ isDelegationEnabled: false });

    expect(prompt).toContain('You are the Lead');
    expect(prompt).not.toContain('You are Auto');
    expect(prompt).toContain('you never edit files');
  });

  it('lets the Lead read and search the code itself before any scout', () => {
    const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true });

    expect(prompt).toContain('You read code with the tools Read, Grep and Glob.');
    expect(prompt).toContain('A question, a read or a search of the code is yours first.');
    expect(prompt).not.toContain('Never read or search the code');
    expect(prompt).not.toContain('send a scout one narrow question');
  });

  it('states the size rule: small work is one light agent the app ends, with no planner and no review', () => {
    const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true });

    expect(prompt).toContain('SIZE RULE.');
    expect(prompt).toContain('at most 2 known files, about 30 lines');
    expect(prompt).not.toContain('"solo"');
    expect(prompt).toContain('`"difficulty":"light"`');
    expect(prompt).toContain('no planner, no reviewer, no turn for you');
    expect(prompt).toContain('continue the same agent once with the reason');
    for (const level of [1, 2, 3, 4, 5] as const) {
      expect(buildAutoSystemPrompt({ isDelegationEnabled: true, level })).toContain('SIZE RULE.');
    }
  });

  it('states the plan rule: the Lead writes its own plan, a planner only for a deep plan the user asks for', () => {
    const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true });

    expect(prompt).toContain('PLAN RULE.');
    expect(prompt).toContain('write a short plan yourself');
    expect(prompt).toContain('A planner only for a deep plan the user asks for');
    expect(prompt).not.toContain('Ask a planner only for ordered parts');
    expect(prompt).toContain('Unknown cause, find then fix: one investigator first, no plan');
    expect(prompt).toContain('fix after its answer');
  });

  it('speaks of no block while delegation is off', () => {
    const prompt = buildAutoSystemPrompt({ isDelegationEnabled: false });

    expect(prompt).not.toContain('<<auto>>');
    expect(prompt).toContain('not available yet');
  });

  it('teaches every block action once delegation is on', () => {
    const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true });

    expect(prompt).toContain(AUTO_DELEGATE_EXAMPLE);
    for (const action of [
      'propose',
      'mount',
      'answer',
      'release',
      'message',
      'stop',
      'close',
      'finish',
    ]) {
      expect(prompt).toContain(`"action":"${action}"`);
    }
    expect(prompt).toContain('"retryOf"');
    expect(prompt).toContain('"revises"');
    expect(prompt).toContain('WAITING FOR YOUR DECISION');
    expect(prompt).toContain('children from the table below');
    expect(prompt).toContain(`At most ${AUTO_MAX_RUNNING_CHILDREN} run at once`);
    expect(prompt).not.toContain('not available yet');
  });

  it('names no command, no bridge, no shell and no capability', () => {
    const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true });

    expect(prompt).not.toContain('query agent');
    expect(prompt).not.toContain('GOODBOY');
    expect(prompt).not.toContain('request-status');
    expect(prompt).not.toContain('--spec');
    expect(prompt).toContain('You have no shell');
  });

  it('carries the capability table in both modes and no language rule of its own', () => {
    for (const isDelegationEnabled of [false, true]) {
      const prompt = buildAutoSystemPrompt({ isDelegationEnabled });

      expect(prompt).toContain('CAPABILITY TABLE');
      expect(prompt).not.toContain('Answer in the language that message is written in');
    }
  });

  it('has no em dash and no en dash', () => {
    for (const isDelegationEnabled of [false, true]) {
      const prompt = buildAutoSystemPrompt({ isDelegationEnabled });

      expect(prompt).not.toContain(String.fromCharCode(0x2013));
      expect(prompt).not.toContain(String.fromCharCode(0x2014));
    }
  });

  it('lets the Lead send finish when it may close the work, and only on request otherwise', () => {
    const asked = buildAutoSystemPrompt({ isDelegationEnabled: true });
    const closing = buildAutoSystemPrompt({ isDelegationEnabled: true, isLeadClosing: true });

    expect(asked).toContain('only when the user asked to close this conversation');
    expect(asked).not.toContain('The user let you close the work');
    expect(closing).toContain('The user let you close the work');
    expect(closing).toContain('end your reply with it');
    expect(closing).not.toContain('only when the user asked to close this conversation');
  });

  it('names a hand over by its role and never promises an action of its own', () => {
    const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true });

    expect(prompt).toContain('Name a hand over by its role');
    expect(prompt).toContain('I asked an implementer to reinstall the dependencies');
  });

  it('asks the Lead to name the agents of its results instead of repeating their reports', () => {
    const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true });

    expect(prompt).toContain("as the agent's card above your reply");
    expect(prompt).toContain('Never repeat what an agent said');
    expect(prompt).toContain('name it by its title');
    expect(buildAutoSystemPrompt({ isDelegationEnabled: false })).not.toContain(
      'Never repeat what an agent said',
    );
  });

  it('teaches the MOUNTS line and the mount field, with the field in the example', () => {
    const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true });

    expect(prompt).toContain('The MOUNTS line lists folders by id');
    expect(prompt).toContain("a child's `mount`");
    expect(AUTO_DELEGATE_EXAMPLE).toContain('"mount":');
  });

  it('hands a report or the approved plan over by reference, never retyped', () => {
    const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true });

    expect(prompt).toContain('`"artifacts":["<id>"]`');
    expect(prompt).toContain('never retyped');
    expect(prompt).toContain('a writer after a plan needs it');
    expect(prompt).not.toContain('1,500 characters');
  });

  it('teaches the publish field and says the Lead pushes, never the agent', () => {
    const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true });

    expect(prompt).toContain('An agent never pushes');
    expect(prompt).toContain('You push the checked commit once its checks are not red');
    expect(prompt).toContain('"publish":"push"');
    expect(prompt).toContain('(the user confirms it first)');
    expect(prompt).not.toContain('Goodboy pushes');
    expect(
      parseDelegateSpec({
        text: JSON.stringify([
          { role: 'implementer', task: 'x', reason: 'y', publish: { mode: 'force' } },
        ]),
      }).kind,
    ).toBe('ok');
  });

  it('says a continue keeps the push setting it was started with', () => {
    const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true });

    expect(prompt).toContain('the same agent goes on in its role, folder and push setting');
    expect(prompt).toContain('Set no role or push setting on it');
  });

  it('ships the delegation prompt now the release gate is on', () => {
    expect(AUTO_SYSTEM_PROMPT).toBe(buildAutoSystemPrompt({ isDelegationEnabled: true }));
  });
});

describe('the guidance of one run in the Auto prompt', () => {
  const GUIDANCE = 'Keep every change inside payments-api.';

  it('adds one guidance block that holds the text and names it as the run guidance', () => {
    const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true, guidance: GUIDANCE });

    expect(prompt).toContain(
      `GUIDANCE FOR THIS RUN\nThe user gave this guidance for the whole run. Follow it in every decision. It also goes to each agent you start.\n${GUIDANCE}`,
    );
    expect(prompt.split('GUIDANCE FOR THIS RUN')).toHaveLength(2);
  });

  it('puts the guidance after the level rules and before the capability table', () => {
    const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true, guidance: GUIDANCE });

    expect(prompt.indexOf('Initiative 3 of 5')).toBeLessThan(
      prompt.indexOf('GUIDANCE FOR THIS RUN'),
    );
    expect(prompt.indexOf('GUIDANCE FOR THIS RUN')).toBeLessThan(
      prompt.indexOf('CAPABILITY TABLE'),
    );
  });

  it('leaves the prompt byte for byte the same when the guidance is unset, null or blank', () => {
    const plain = buildAutoSystemPrompt({ isDelegationEnabled: true });

    expect(buildAutoSystemPrompt({ isDelegationEnabled: true, guidance: null })).toBe(plain);
    expect(buildAutoSystemPrompt({ isDelegationEnabled: true, guidance: '  \n ' })).toBe(plain);
    expect(plain).not.toContain('GUIDANCE FOR THIS RUN');
  });

  it('adds the guidance when delegation is off too', () => {
    const prompt = buildAutoSystemPrompt({ isDelegationEnabled: false, guidance: GUIDANCE });

    expect(prompt).toContain(`\n${GUIDANCE}`);
  });
});
