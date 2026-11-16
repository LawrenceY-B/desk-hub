import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { hashPassword, verifyPassword } from './password.service.js';

const PASSWORD = 'correct horse battery staple';

let stored: string;

before(async () => {
  stored = await hashPassword(PASSWORD);
});

describe('hashPassword', () => {
  test('returns scrypt:<salt>:<hash> in base64url', () => {
    const [prefix, salt, hash, ...rest] = stored.split(':');

    assert.equal(prefix, 'scrypt');
    assert.equal(Buffer.from(salt!, 'base64url').length, 16);
    assert.equal(Buffer.from(hash!, 'base64url').length, 64);
    assert.deepEqual(rest, []);
    assert.match(stored, /^[\w:-]+$/);
  });

  test('gives a different result each time because the salt is random', async () => {
    assert.notEqual(await hashPassword(PASSWORD), stored);
  });

  test('does not contain the password', () => {
    assert.ok(!stored.includes(PASSWORD));
  });
});

describe('verifyPassword', () => {
  test('accepts the right password', async () => {
    assert.equal(await verifyPassword(PASSWORD, stored), true);
  });

  test('rejects a wrong password', async () => {
    assert.equal(await verifyPassword('correct horse battery stapler', stored), false);
    assert.equal(await verifyPassword('', stored), false);
  });

  test('accepts the password against any of its hashes', async () => {
    assert.equal(await verifyPassword(PASSWORD, await hashPassword(PASSWORD)), true);
  });

  test('returns false instead of throwing for malformed stored values', async () => {
    const [, salt, hash] = stored.split(':');
    const malformed = [
      '',
      'not-a-hash',
      `bcrypt:${salt}:${hash}`,
      `scrypt:${salt}`,
      `scrypt::${hash}`,
      `scrypt:${salt}:${hash!.slice(0, -10)}`,
      `scrypt:${salt!.slice(0, -4)}:${hash}`,
    ];

    for (const value of malformed) {
      assert.equal(await verifyPassword(PASSWORD, value), false, `expected false for "${value}"`);
    }
  });
});
