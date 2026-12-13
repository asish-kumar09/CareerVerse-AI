import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
  validateRegistrationInput,
  validateLoginInput,
  parseCookieHeader,
} from './auth-security';

test('scrypt password hashing produces unique salts and verifies accurately', () => {
  const hashA = hashPassword('StrongPass!2026');
  const hashB = hashPassword('StrongPass!2026');
  assert.notEqual(hashA, hashB, 'Each hash should use a fresh random salt');
  assert.equal(verifyPassword('StrongPass!2026', hashA), true);
  assert.equal(verifyPassword('WrongPass!2026', hashA), false);
  assert.equal(verifyPassword('StrongPass!2026', 'malformed-hash'), false);
});

test('HMAC session token signs, verifies, rejects tampering, and enforces expiration', () => {
  const secret = 'test-signing-secret-at-least-32-chars-long';
  const now = 1_700_000_000;
  const token = signSessionToken(
    { uid: 'local_123', email: 'maya@example.com', name: 'Maya Lin' },
    secret,
    now,
  );

  const decoded = verifySessionToken(token, secret, now + 100);
  assert.ok(decoded);
  assert.equal(decoded.uid, 'local_123');
  assert.equal(decoded.email, 'maya@example.com');
  assert.equal(decoded.name, 'Maya Lin');

  // Tampered payload rejected
  const parts = token.split('.');
  const tampered = `${parts[0]}.${parts[1]}x.${parts[2]}`;
  assert.equal(verifySessionToken(tampered, secret, now + 100), null);

  // Expired token rejected
  assert.equal(verifySessionToken(token, secret, now + 60 * 60 * 24 * 8), null);
});

test('registration and login validation catches malformed inputs', () => {
  const badName = validateRegistrationInput({
    displayName: 'A',
    email: 'maya@example.com',
    password: 'password123',
  });
  assert.equal(badName.valid, false);

  const badEmail = validateRegistrationInput({
    displayName: 'Maya Lin',
    email: 'not-an-email',
    password: 'password123',
  });
  assert.equal(badEmail.valid, false);

  const shortPwd = validateRegistrationInput({
    displayName: 'Maya Lin',
    email: 'Maya@Example.com',
    password: 'short',
  });
  assert.equal(shortPwd.valid, false);

  const good = validateRegistrationInput({
    displayName: '  Maya Lin  ',
    email: '  Maya@Example.com  ',
    password: 'password123',
    targetRole: 'ML Engineer',
  });
  assert.equal(good.valid, true);
  assert.equal(good.normalizedEmail, 'maya@example.com');
  assert.equal(good.cleanName, 'Maya Lin');
  assert.equal(good.cleanTargetRole, 'ML Engineer');

  assert.equal(validateLoginInput({ email: 'maya@example.com', password: '' }).valid, false);
  assert.equal(validateLoginInput({ email: 'maya@example.com', password: 'abc' }).valid, true);
});

test('parseCookieHeader extracts named cookies safely', () => {
  const cookies = parseCookieHeader('foo=bar; cv_session=cv1.abc.def; theme=light');
  assert.equal(cookies.cv_session, 'cv1.abc.def');
  assert.equal(cookies.theme, 'light');
});
