import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { makeServer } from '../server/index.js';
import { findPlace as serverFind } from '../server/places.js';

// The app folder has no "type": "module", so load its source directly.
const src = await readFile(new URL('../testflight/src/places.js', import.meta.url), 'utf8');
const { findPlace, toStored, fromStored, MAX_AGE_MS } = await import('data:text/javascript,' + encodeURIComponent(src));
const ok = body => async () => new Response(JSON.stringify(body));
const fail = async () => { throw new Error('offline'); };
const hyatt = { displayName: { text: 'Grand Hyatt Taipei' }, location: { latitude: 25.0353, longitude: 121.5627 } };

async function withServer(options, run) {
  const server = makeServer(options);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  try { await run(`http://127.0.0.1:${server.address().port}/api/place`); } finally { await new Promise(r => server.close(r)); }
}
const post = (url, data, headers = {}) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(data) });

test('server asks Google for name and location only and skips places outside greater Taipei', async () => {
  let sent;
  const fetchImpl = async (url, init) => { sent = init; return new Response(JSON.stringify({ places: [{ displayName: { text: 'Grand Hyatt New York' }, location: { latitude: 40.75, longitude: -73.97 } }, hyatt] })); };
  assert.deepEqual(await serverFind({ query: 'Grand Hyatt', locale: 'en' }, { apiKey: 'k', fetchImpl }), { name: 'Grand Hyatt Taipei', lat: 25.0353, lng: 121.5627 });
  assert.equal(sent.headers['X-Goog-FieldMask'], 'places.displayName,places.location');
  assert.equal(await serverFind({ query: 'zzz', locale: 'en' }, { apiKey: 'k', fetchImpl: ok({}) }), null);
});

test('endpoint validates input, hides provider errors and refuses other websites', async () => {
  await withServer({ hasPlaceKey: () => true, place: async ({ query }) => ({ name: query, lat: 25, lng: 121.5 }) }, async url => {
    assert.deepEqual(await (await post(url, { query: ' Regent Taipei ' })).json(), { place: { name: 'Regent Taipei', lat: 25, lng: 121.5 } });
    assert.equal((await post(url, { query: '' })).status, 400);
    assert.equal((await post(url, { query: 'x'.repeat(201) })).status, 400);
    assert.equal((await post(url, { query: 'x'.repeat(3000) })).status, 413);
    assert.equal((await post(url, { query: 'x' }, { Origin: 'https://other.example' })).status, 403);
    assert.equal((await fetch(url)).status, 405);
  });
  await withServer({ hasPlaceKey: () => false }, async url => assert.equal((await post(url, { query: 'x' })).status, 503));
  await withServer({ hasPlaceKey: () => true, place: async () => { throw new Error('secret-detail'); } }, async url => {
    const res = await post(url, { query: 'x' });
    assert.equal(res.status, 502);
    assert.ok(!(await res.text()).includes('secret-detail'));
  });
});

test('app uses the hotel from place search', async () => {
  assert.deepEqual(await findPlace('Grand Hyatt', { locale: 'en', geocode: fail, now: 5, fetchImpl: ok({ place: { name: 'Grand Hyatt Taipei', lat: 25.0353, lng: 121.5627 } }) }),
    { custom: 'Grand Hyatt', label: 'Grand Hyatt Taipei', google: true, at: 5, lat: 25.0353, lng: 121.5627 });
});

test('app falls back to address lookup, and errors only when both fail', async () => {
  const geocode = async () => [{ latitude: 25.03, longitude: 121.56 }];
  for (const fetchImpl of [fail, ok({ place: null }), async () => new Response('', { status: 503 })]) {
    assert.deepEqual(await findPlace('No. 2, Songshou Road', { locale: 'en', geocode, fetchImpl }), { custom: 'No. 2, Songshou Road', lat: 25.03, lng: 121.56 });
  }
  await assert.rejects(findPlace('x', { locale: 'en', geocode: fail, fetchImpl: fail }));
  assert.equal(await findPlace('x', { locale: 'en', geocode: async () => [], fetchImpl: fail }), null);
});

test('saved Google results drop the place name and expire after 30 days', () => {
  const defaults = { origin: { st: 13 } };
  const saved = toStored({ origin: { custom: 'Hyatt', label: 'Grand Hyatt Taipei', google: true, at: 0, lat: 1, lng: 2 } });
  assert.equal('label' in saved.origin, false);
  assert.equal(fromStored(saved, defaults, MAX_AGE_MS - 1).origin.custom, 'Hyatt');
  assert.deepEqual(fromStored(saved, defaults, MAX_AGE_MS).origin, { st: 13 });
});
