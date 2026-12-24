import { simulationClock } from '../src/refugio/clock.js'
import test from 'node:test'
import assert from 'node:assert/strict'

test('Reloj de 60 pasos ante redondeos, pantallas rápidas, pausas y bloqueo', (t) => {
  for (const hz of [30, 60, 90, 120, 144]) {
    const advance = simulationClock()
    let total = 0, previous = 0, debt = 0, uneven = 0
    for (let i = 0; i <= 60 * hz; i++) {
      const now = Math.round(i * 10000 / hz) / 10
      const n = advance(now)
      total += n
      assert.ok(Math.abs(total - now * 0.06) <= 0.501)
      if (hz === 60 && i) {
        assert.equal(n, 1)
        debt += now - previous
        let old = 0
        while (debt >= 1000 / 60) {
          old++
          debt -= 1000 / 60
        }
        if (old !== 1) uneven++
      }
      previous = now
    }
    if (hz === 60) t.diagnostic(JSON.stringify({ uneven, corrected: 0 }))
    assert.equal(total, 3600)
    assert.equal(advance(90000), 5)
    advance(null)
    assert.equal(advance(100000), 0)
  }
})
