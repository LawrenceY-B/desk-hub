import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { SessionModel } from '@/models/session.model.js';
import { useTestDatabase } from '@/test/db.js';
import { login } from './auth.service.js';
import { findSession } from './session.service.js';

// Matches ADMIN_PASSWORD_HASH in .env.test.
const TEST_PASSWORD = 'test-password-123';
const NOW = new Date('2026-11-16T12:00:00.000Z');

describe('auth.service login (MongoDB)', () => {
  const { isConnected, requireDb } = useTestDatabase('auth');

  beforeEach(async () => {
    if (isConnected()) await SessionModel.deleteMany({});
  });

  test('the right password creates a working session', async (t) => {
    if (!requireDb(t)) return;
    const session = await login(TEST_PASSWORD, NOW);

    assert.ok(session);
    assert.equal(await findSession(session.token, NOW), true);
  });

  test('a wrong password returns null and creates no session', async (t) => {
    if (!requireDb(t)) return;

    for (const password of ['wrong-password-123', '', TEST_PASSWORD.toUpperCase(), `${TEST_PASSWORD} `]) {
      assert.equal(await login(password, NOW), null, `expected null for "${password}"`);
    }
    assert.equal(await SessionModel.countDocuments(), 0);
  });
});
