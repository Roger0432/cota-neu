import assert from 'node:assert/strict'
import test from 'node:test'
import { resorts } from '../backend/src/catalog.ts'
import { dayPasses, formatFare } from './src/dayPasses.ts'

test('Every resort has an adult day pass, a local currency and a sales link', () => {
    assert.deepEqual(new Set(Object.keys(dayPasses)), new Set(resorts.map(r => r.slug)))
    for (const { slug, zone } of resorts) {
        const pass = dayPasses[slug]
        assert.ok(pass.adult, slug)
        const currency = ['suissa', 'liechtenstein'].includes(zone) ? 'CHF' : 'EUR'
        assert.equal(pass.currency ?? 'EUR', currency, slug)
        assert.equal(new URL(pass.url).protocol, 'https:', slug)
        if (pass.source) assert.equal(new URL(pass.source).protocol, 'https:', slug)
    }
})

test('All published fares are positive, with ranges in ascending order', () => {
    for (const [slug, pass] of Object.entries(dayPasses)) {
        for (const fare of [pass.adult, pass.youth, pass.child, pass.senior]) {
            if (fare == null) continue
            if (Array.isArray(fare)) {
                assert.equal(fare.length, 2, slug)
                assert.ok(fare[0] < fare[1], slug)
                assert.notEqual(pass.pricing, 'from', slug)
            }
            for (const amount of [fare].flat()) {
                assert.ok(Number.isFinite(amount) && amount > 0, slug)
            }
        }
    }
})

test('The default price is for an adult and preserves cents, ranges and starting prices', () => {
    const pass = { adult: [44.5, 49], child: 33 }
    assert.equal(formatFare(pass), '44,50–49\u00a0€')
    assert.equal(formatFare(pass, pass.child), '33\u00a0€')
    assert.equal(formatFare({ adult: 50.1, pricing: 'from' }), 'Des de 50,10\u00a0€')
    assert.equal(formatFare({ adult: 89, currency: 'CHF' }), '89\u00a0CHF')
})
