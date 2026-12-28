import test from 'node:test';
import assert from 'node:assert/strict';
import { speak, spokenRange, nepaliNumber } from '../src/normalize.js';

const cases = {
  '16,096 जना': 'सोह्र हजार छयानब्बे जना',
  '२०८२/८३ मा': 'दुई हजार बयासी-त्रियासी मा',
  '2082/83 मा': 'दुई हजार बयासी-त्रियासी मा',
  '2025/26 मा': 'twenty twenty-five twenty-six मा',
  '2019-2024': 'twenty nineteen twenty twenty-four',
  '1994 मा': 'nineteen ninety-four मा',
  '2007 मा': 'two thousand seven मा',
  'रु. 500 तिर': 'रु पाँच सय तिर',
  'रु. 1,25,000': 'रु एक लाख पच्चीस हजार',
  '2000 रुपैयाँ': 'दुई हजार रुपैयाँ',
  '30% सम्म': 'तीस प्रतिशत सम्म',
  '3.5 गुणा': 'तीन दशमलव पाँच गुणा',
  '8 GB RAM': 'eight GB RAM',
  '8GB': 'eight GB',
  'iPhone 17 किन': 'iPhone seventeen किन',
  '5G र H264': '5G र H264',
  '5-10 मिनेट': 'पाँच देखि दस मिनेट',
  'Khaltiमा': 'खल्तीमा',
  '1111 मा call': 'one one one one मा call',
  '21111 जना': 'एक्काइस हजार एक सय एघार जना',
  '9841234567': 'नौ आठ चार एक दुई तीन चार पाँच छ सात',
  '{{n:2028}} हो': '2028 हो',
  'यो 5। अनि': 'यो पाँच। अनि',
  'version 1.2.3 हो': 'version 1.2.3 हो',
  'PAID भन्छ': 'PAID भन्छ',
};
for (const [input, want] of Object.entries(cases)) test(`speaks ${input}`, () => assert.equal(speak(input).spoken, want));

test('number words are complete', () => {
  assert.equal(new Set(Array.from({ length: 100 }, (_, i) => nepaliNumber(i))).size, 100);
  assert.equal(nepaliNumber(10_00_00_000), 'दस करोड');
});
test('a displayed word maps to all of its spoken words', () => {
  const s = speak('करिब 16,096 जना');
  assert.equal(s.spoken.slice(...spokenRange(s.pieces, 5, 11)), 'सोह्र हजार छयानब्बे');
  assert.equal(s.spoken.slice(...spokenRange(s.pieces, 12, 15)), 'जना');
});
