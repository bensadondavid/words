import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeAnswer, schedule, secondsLeft } from '../lib/study/practice.ts'

test('the timer uses a hard deadline even after a suspended tab resumes', () => {
  assert.equal(secondsLeft(60000, 0), 60)
  assert.equal(secondsLeft(60000, 59999), 1)
  assert.equal(secondsLeft(60000, 60000), 0)
  assert.equal(secondsLeft(60000, 76000), 0)
})

test('sprints and writing use the same normalization without losing accents', () => {
  assert.equal(normalizeAnswer('  L’ÉTÉ  indien '), "l'été indien")
  assert.notEqual(normalizeAnswer('été'), normalizeAnswer('ete'))
})

test('reviews reset after a lapse and grow after successful recalls', () => {
  const now = Date.UTC(2026, 11, 28, 11, 30)
  assert.deepEqual(schedule('again', 30, now), { days: 0, dueAt: now + 600000 })
  assert.deepEqual(schedule('hard', 30, now), { days: 1, dueAt: now + 86400000 })
  const first = schedule('known', 0, now)
  assert.equal(first.days, 3)
  assert.equal(schedule('known', first.days, first.dueAt).days, 6)
  assert.equal(schedule('known', 160, now).days, 180)
})
