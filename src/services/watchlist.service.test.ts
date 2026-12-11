import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { WatchlistModel } from '@/models/watchlist.model.js';
import { useTestDatabase } from '@/test/db.js';
import { findUnknownAdded, getWatchlist, saveWatchlist } from './watchlist.service.js';

const now = new Date('2026-12-11T12:00:00.000Z');
const listed = new Set(['MTNGH', 'GCB', 'SCB', 'EGH', 'TOTAL']);

describe('findUnknownAdded', () => {
  test('flags only added tickers that are not listed', () => {
    assert.deepEqual(findUnknownAdded(['MTNGH', 'FAKECO'], [], listed), ['FAKECO']);
  });

  test('keeps a saved ticker that is no longer listed', () => {
    assert.deepEqual(findUnknownAdded(['GONE', 'MTNGH'], ['GONE'], listed), []);
  });
});

describe('watchlist.service (MongoDB)', () => {
  const { isConnected, requireDb } = useTestDatabase('watchlist');

  beforeEach(async () => {
    if (isConnected()) await WatchlistModel.deleteMany({});
  });

  test('is empty, never saved, by default, and reading writes nothing', async (t) => {
    if (!requireDb(t)) return;
    assert.deepEqual(await getWatchlist(), { tickers: [], updatedAt: null });
    assert.equal(await WatchlistModel.countDocuments(), 0);
  });

  test('saves listed tickers in order', async (t) => {
    if (!requireDb(t)) return;
    const result = await saveWatchlist(['TOTAL', 'MTNGH'], listed, now);
    const watchlist = { tickers: ['TOTAL', 'MTNGH'], updatedAt: now.toISOString() };

    assert.deepEqual(result, { ok: true, watchlist });
    assert.deepEqual(await getWatchlist(), watchlist);
  });

  test('rejects an unknown added ticker and saves nothing', async (t) => {
    if (!requireDb(t)) return;
    assert.deepEqual(await saveWatchlist(['MTNGH', 'FAKECO'], listed, now), {
      ok: false,
      reason: 'unknown-tickers',
      tickers: ['FAKECO'],
    });
    assert.equal(await WatchlistModel.countDocuments(), 0);
  });

  test('a delisted ticker already saved can be kept and reordered', async (t) => {
    if (!requireDb(t)) return;
    await WatchlistModel.create({ _id: 'watchlist', tickers: ['GONE', 'MTNGH'], updatedAt: now.toISOString() });

    const result = await saveWatchlist(['MTNGH', 'GONE'], listed, now);
    assert.equal(result.ok, true);
    assert.deepEqual((await getWatchlist()).tickers, ['MTNGH', 'GONE']);
  });

  test('without a stock list, adding fails but removing and reordering work', async (t) => {
    if (!requireDb(t)) return;
    await saveWatchlist(['MTNGH', 'GCB', 'SCB'], listed, now);

    assert.deepEqual(await saveWatchlist(['MTNGH', 'EGH'], null, now), { ok: false, reason: 'stocks-unavailable' });
    assert.equal((await saveWatchlist(['SCB', 'MTNGH'], null, now)).ok, true);
    assert.deepEqual((await getWatchlist()).tickers, ['SCB', 'MTNGH']);
  });

  test('an empty watchlist can be saved', async (t) => {
    if (!requireDb(t)) return;
    await saveWatchlist(['MTNGH'], listed, now);
    assert.equal((await saveWatchlist([], null, now)).ok, true);
    assert.deepEqual((await getWatchlist()).tickers, []);
  });
});
