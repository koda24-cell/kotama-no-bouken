import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from './frame_probe.mjs';

test('time-weighted cadence and nearest rank', () => {
  const data = [...Array(94).fill(10), ...Array(6).fill(60)];
  assert.deepEqual(summarize(data.reverse()), {
    samples: 100, durationMs: 1300, fps: 100000 / 1300, p50Ms: 10, p95Ms: 60, maxMs: 60
  });
});

test('invalid samples', () => {
  for (const value of [NaN, Infinity, 0, -1]) assert.throws(() => summarize(Array(30).fill(value)));
  assert.throws(() => summarize(Array(29).fill(10)));
});
