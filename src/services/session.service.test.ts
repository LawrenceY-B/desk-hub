import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { SessionModel } from '@/models/session.model.js';
import { useTestDatabase } from '@/test/db.js';
import { generateDeviceKey } from './device.service.js';
import {
  createSession,
  deleteSession,
  findSession,
  generateSessionToken,
  hashSessionToken,
} from './session.service.js';

const NOW = new Date('2026-11-16T12:00:00.000Z');
const DAY_MS = 24 * 60 * 60 * 1000;

describe('session tokens', () => {
  test('tokens are prefixed, long and unique', () => {
    const a = generateSessionToken();
    assert.match(a, /^dhs_[A-Za-z0-9_-]{43}$/);
    assert.notEqual(a, generateSessionToken());
  });

  test('hashing is stable and does not contain the token', () => {
    const token = generateSessionToken();
    assert.equal(hashSessionToken(token), hashSessionToken(token));
    assert.ok(!hashSessionToken(token).includes(token.slice(4)));
  });
});

describe('session.service (MongoDB)', () => {
  const { isConnected, requireDb } = useTestDatabase('sessions', async () => {
    await SessionModel.syncIndexes();
  });

  beforeEach(async () => {
    if (isConnected()) await SessionModel.deleteMany({});
  });

  test('createSession stores only the hash and expires in 30 days', async (t) => {
    if (!requireDb(t)) return;
    const { token, expiresAt } = await createSession(NOW);

    assert.equal(expiresAt.getTime(), NOW.getTime() + 30 * DAY_MS);
    const docs = await SessionModel.find().lean();
    assert.equal(docs.length, 1);
    assert.equal(docs[0]!.tokenHash, hashSessionToken(token));
    assert.ok(!JSON.stringify(docs).includes(token));
    assert.ok(docs[0]!.expiresAt instanceof Date);
  });

  test('findSession is true for a live session', async (t) => {
    if (!requireDb(t)) return;
    const { token } = await createSession(NOW);

    assert.equal(await findSession(token, NOW), true);
    assert.equal(await findSession(token, new Date(NOW.getTime() + 29 * DAY_MS)), true);
  });

  test('findSession is false once the session has expired, before the TTL cleanup runs', async (t) => {
    if (!requireDb(t)) return;
    const { token, expiresAt } = await createSession(NOW);

    assert.equal(await findSession(token, expiresAt), false);
    assert.equal(await findSession(token, new Date(NOW.getTime() + 31 * DAY_MS)), false);
    assert.equal(await SessionModel.countDocuments(), 1);
  });

  test('findSession is false for unknown tokens, device keys and junk', async (t) => {
    if (!requireDb(t)) return;
    await createSession(NOW);

    for (const token of [generateSessionToken(), generateDeviceKey(), '', 'dhs_', `dhs_${'a'.repeat(200)}`]) {
      assert.equal(await findSession(token, NOW), false, `expected false for "${token.slice(0, 20)}"`);
    }
  });

  test('deleteSession logs that session out and leaves others alone', async (t) => {
    if (!requireDb(t)) return;
    const a = await createSession(NOW);
    const b = await createSession(NOW);

    await deleteSession(a.token);

    assert.equal(await findSession(a.token, NOW), false);
    assert.equal(await findSession(b.token, NOW), true);
  });

  test('deleteSession with an unknown token does nothing', async (t) => {
    if (!requireDb(t)) return;
    const { token } = await createSession(NOW);

    await deleteSession(generateSessionToken());

    assert.equal(await findSession(token, NOW), true);
  });

  test('the model has a TTL index on expiresAt', async (t) => {
    if (!requireDb(t)) return;
    const indexes = await SessionModel.collection.indexes();
    const ttl = indexes.find((index) => index.key.expiresAt === 1);

    assert.equal(ttl?.expireAfterSeconds, 0);
  });
});
