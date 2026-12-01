import { describe, expect, it } from 'vitest';
import {
  ORCHESTRATOR_MODEL_PICK_SYSTEM_PROMPT,
  ORCHESTRATOR_SYSTEM_PROMPT,
} from './orchestrator/prompt';
import { ROLE_REGISTRY, SELECTABLE_AGENT_ROLES } from './roles';
import { ROLE_NEEDS, roleNeedsSection } from './roleNeeds';

const ORCHESTRATOR_ROLES = SELECTABLE_AGENT_ROLES.filter(
  (role) => ROLE_REGISTRY[role].workflowEligible,
);

const AUTO_ONLY_ROLES = ['rewriter', 'scribe', 'ci-fixer', 'implementer'] as const;

describe('ROLE_NEEDS', () => {
  it('keeps every row on a role the Orchestrator vocabulary holds', () => {
    for (const row of ROLE_NEEDS) {
      expect(ORCHESTRATOR_ROLES).toContain(row.role);
    }
  });

  it('gives each role at most one row', () => {
    const roles = ROLE_NEEDS.map((row) => row.role);

    expect(new Set(roles).size).toBe(roles.length);
  });

  it('holds no row for the roles only the Lead can start', () => {
    const roles = ROLE_NEEDS.map((row) => row.role);

    for (const role of AUTO_ONLY_ROLES) {
      expect(roles).not.toContain(role);
    }
  });
});

describe('roleNeedsSection', () => {
  it('names the default and the precedence', () => {
    const section = roleNeedsSection();

    expect(section).toContain('the fewest steps');
    expect(section).toContain('the do-not wins');
    expect(section).not.toContain('CI fixer');
  });

  it('lets the Orchestrator skip a scout for what it can read itself', () => {
    expect(roleNeedsSection()).toContain('Your own reads answer it.');
  });

  it('has no em dash and no en dash', () => {
    const text = roleNeedsSection();

    expect(text).not.toContain(String.fromCharCode(0x2013));
    expect(text).not.toContain(String.fromCharCode(0x2014));
  });
});

describe('the prompts that render the table', () => {
  it('puts every row in both Orchestrator prompts and no Lead only role', () => {
    for (const prompt of [ORCHESTRATOR_SYSTEM_PROMPT, ORCHESTRATOR_MODEL_PICK_SYSTEM_PROMPT]) {
      expect(prompt).toContain(roleNeedsSection());
      for (const role of AUTO_ONLY_ROLES) {
        expect(prompt).not.toContain(`- ${role}. Add it when:`);
      }
      for (const row of ROLE_NEEDS) {
        expect(prompt).toContain(`- ${row.role}. Add it when:`);
      }
    }
  });

  it('lets the Orchestrator skip discovery when the goal names the files', () => {
    expect(ORCHESTRATOR_SYSTEM_PROMPT).toContain('the goal already names the files to change');
  });
});
