import { test } from 'node:test'
import assert from 'node:assert/strict'
import { labelLines } from '../public/enemy-label.js'

test('enemy labels use the measured width and preserve the original words', () => {
  const width = text => text.replaceAll('Ш','ШШШ').length
  assert.deepEqual(labelLines('Ветер в парусах',width,15),['Ветер в парусах'])
  const name = 'ШШШ маяк волна'
  const lines = labelLines(name,width,10)
  assert.deepEqual(lines,['ШШШ','маяк волна'])
  assert.equal(lines.join(' '),name)
  assert.deepEqual(labelLines('Островок на горизонте',width,14),['Островок','на горизонте'])
  assert.deepEqual(labelLines('Свет на камнях',width,9),['Свет','на камнях'])
  assert.deepEqual(labelLines('Свет на камнях',width,8),['Свет на','камнях'])
})
