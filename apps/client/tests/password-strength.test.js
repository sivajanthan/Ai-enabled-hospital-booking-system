import { describe, it, expect } from 'vitest';
import { evaluatePasswordStrength } from '../src/features/auth/AuthModal.jsx';

describe('Password Strength Policy Evaluator', () => {
  it('flags weak short passwords', () => {
    const checks = evaluatePasswordStrength('abc123');
    expect(checks.every((c) => c.ok)).toBe(false);
  });

  it('passes strong 12+ character passwords with mixed classes', () => {
    const checks = evaluatePasswordStrength('AuraCare@Admin2026!');
    expect(checks.every((c) => c.ok)).toBe(true);
  });
});
