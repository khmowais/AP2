import { describe, expect, it } from 'vitest';

import {
  formatPhoneNumber,
  toDialUri,
  toInternationalDigits,
  toWhatsAppUri,
} from '@/domain/phone';

describe('toInternationalDigits', () => {
  it('keeps a number that already starts with a plus', () => {
    expect(toInternationalDigits('+92 300 1234567', 'PK')).toBe('923001234567');
  });

  it('strips the international 00 prefix', () => {
    expect(toInternationalDigits('0092 300 1234567', 'PK')).toBe('923001234567');
  });

  it('converts a local Pakistani number using 92', () => {
    expect(toInternationalDigits('0300-1234567', 'PK')).toBe('923001234567');
  });

  it('converts a national number without a trunk zero', () => {
    expect(toInternationalDigits('3001234567', 'PK')).toBe('923001234567');
  });

  it('does not double-prefix a number that already includes the country code', () => {
    expect(toInternationalDigits('923001234567', 'PK')).toBe('923001234567');
  });

  it('handles non-Pakistani country codes', () => {
    expect(toInternationalDigits('041 123 4567', 'NO')).toBe('47411234567');
    expect(toInternationalDigits('(416) 555-0123', 'CA')).toBe('14165550123');
  });

  it('rejects empty, too short and too long values', () => {
    expect(toInternationalDigits('', 'PK')).toBeNull();
    expect(toInternationalDigits('123', 'PK')).toBeNull();
    expect(toInternationalDigits('+1234567890123456789', 'PK')).toBeNull();
  });

  it('rejects a lone trunk zero', () => {
    expect(toInternationalDigits('0', 'PK')).toBeNull();
  });
});

describe('toDialUri', () => {
  it('builds a tel URI with a leading plus', () => {
    expect(toDialUri('0300 1234567', 'PK')).toBe('tel:+923001234567');
  });

  it('returns null for unusable numbers', () => {
    expect(toDialUri('abc', 'PK')).toBeNull();
  });
});

describe('toWhatsAppUri', () => {
  it('builds a wa.me click-to-chat URI', () => {
    expect(toWhatsAppUri('0300 1234567', 'PK')).toBe('https://wa.me/923001234567');
  });

  it('returns null for unusable numbers', () => {
    expect(toWhatsAppUri('12', 'PK')).toBeNull();
  });
});

describe('formatPhoneNumber', () => {
  it('trims surrounding whitespace only', () => {
    expect(formatPhoneNumber('  +92 300 1234567  ')).toBe('+92 300 1234567');
  });
});
