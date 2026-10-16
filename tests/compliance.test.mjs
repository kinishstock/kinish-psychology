import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CONSENT_TYPES, JURISDICTIONS, defaultConsents, setConsent, consentRecord, publicationStatus, snapshotOrder, marketState,
} from '../js/compliance.js';

test('по умолчанию ни один рынок не открыт и продукт не публикуется', () => {
  for (const code of Object.keys(JURISDICTIONS)) {
    assert.equal(publicationStatus('video_lesson', code).allowed, false);
    assert.equal(publicationStatus('consultation', code).allowed, false);
  }
  assert.equal(marketState('UA').review_status, 'not_reviewed');
  assert.equal(marketState('XX'), null);
});

test('консультация не публикуется, пока не подтверждён профессиональный статус', () => {
  const markets = { UA: { ...marketState('UA'), review_status: 'reviewed', enabled: true } };
  assert.deepEqual(publicationStatus('consultation', 'UA', markets), { allowed: false, reason: 'professional_status_not_confirmed' });
  assert.equal(publicationStatus('video_lesson', 'UA', markets).allowed, true);
  markets.UA.professionalStatusConfirmed = true;
  assert.deepEqual(publicationStatus('consultation', 'UA', markets), { allowed: false, reason: 'age_rules_not_confirmed' });
  assert.equal(publicationStatus('consultation', 'UA', markets, { ageRulesConfirmed: true }).allowed, true);
});

test('неизвестные продукт и рынок отклоняются', () => {
  assert.equal(publicationStatus('diagnosis', 'UA').reason, 'unknown_product');
  assert.equal(publicationStatus('video_lesson', 'XX').reason, 'unknown_market');
});

test('согласия по умолчанию сняты, маркетинг не включается сам', () => {
  const consents = defaultConsents();
  assert.deepEqual(Object.values(consents), CONSENT_TYPES.map(() => false));
  assert.equal(consents.marketing, false);
});

test('setConsent не меняет исходный объект и отклоняет неизвестный тип', () => {
  const before = defaultConsents();
  const after = setConsent(before, 'marketing', true);
  assert.equal(before.marketing, false);
  assert.equal(after.marketing, true);
  assert.throws(() => setConsent(before, 'recording', true), /Unknown consent type/);
});

test('отзыв согласия фиксируется как withdrawn с версией текста', () => {
  const now = new Date('2026-10-16T10:00:00Z');
  const granted = consentRecord({ customerId: 'c1', type: 'marketing', granted: true, textVersion: 'v1', language: 'uk', now });
  const withdrawn = consentRecord({ customerId: 'c1', type: 'marketing', granted: false, textVersion: 'v1', language: 'uk', now });
  assert.equal(granted.status, 'granted');
  assert.equal(withdrawn.status, 'withdrawn');
  assert.equal(withdrawn.text_version, 'v1');
});

test('цена заказа фиксируется на момент покупки', () => {
  const product = { id: 'v1', price: 4900, currency: 'USD' };
  const order = snapshotOrder(product, { customerId: 'c1', now: new Date('2026-10-16T10:00:00Z') });
  product.price = 9900;
  assert.equal(order.amount, 4900);
  assert.equal(order.payment_status, 'not_paid_demo');
});
