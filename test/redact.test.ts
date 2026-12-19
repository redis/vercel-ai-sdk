import { describe, expect, it } from 'vitest';
import { redact } from '../src/redact.js';
import cases from './fixtures/redaction.json' with { type: 'json' };

describe('redact', () => {
  it.each(cases)('$name', ({ input, expected }) => {
    expect(redact(input)).toBe(expected);
  });

  it('handles large unmatched regions and credential-like text', () => {
    expect(redact(`safe<private>${'x'.repeat(100_000)}`)).toBe('safe');
    expect(redact(`password="${'x'.repeat(100_000)}"`)).toBe('password="[REDACTED]"');
    expect(redact('a'.repeat(100_000))).toHaveLength(100_000);
  });
});
