import { describe, expect, it } from 'vitest';

import {
  formatFileSize,
  formatFrequency,
  formatLocation,
  formatOffset,
  formatOperatorLocation,
  formatRepeaterFrequencySummary,
  formatTone,
  formatVerificationStatus,
} from '@/domain/format';
import type { Operator, Repeater } from '@/domain/types';

const operator: Operator = {
  id: 'op-1',
  callsign: 'AP2TEST',
  name: 'Demo Operator',
  city: 'Islamabad',
  region: 'Islamabad Capital Territory',
  country: 'Pakistan',
  countryCode: 'PK',
  location: { latitude: 33.69, longitude: 73.06 },
  locationPrecision: 'city',
  capabilities: [],
};

const repeater: Repeater = {
  id: 'test',
  callsign: 'AP2TEST',
  outputFrequencyMHz: 145.725,
  inputFrequencyMHz: 145.125,
  offsetMHz: -0.6,
  tone: { type: 'ctcss', value: '88.5 Hz' },
  mode: 'FM',
  band: '2m',
  city: 'Islamabad',
  region: 'Islamabad Capital Territory',
  country: 'Pakistan',
  countryCode: 'PK',
  location: { latitude: 33.69, longitude: 73.06 },
  locationPrecision: 'city',
  status: 'reported-operational',
  verificationStatus: 'unverified',
  source: { name: 'Test', url: 'https://example.org' },
  lastCheckedAt: '2026-12-12',
};

describe('formatFrequency', () => {
  it('always shows three decimals', () => {
    expect(formatFrequency(144.01)).toBe('144.010 MHz');
    expect(formatFrequency(433.2)).toBe('433.200 MHz');
  });
});

describe('formatOffset', () => {
  it('adds a plus sign for positive offsets', () => {
    expect(formatOffset(5)).toBe('+5.000 MHz');
  });

  it('keeps negative offsets and omits missing offsets', () => {
    expect(formatOffset(-0.6)).toBe('-0.600 MHz');
    expect(formatOffset(undefined)).toBeNull();
  });
});

describe('formatTone', () => {
  it('formats CTCSS and DMR colour codes', () => {
    expect(formatTone(repeater)).toBe('CTCSS 88.5 Hz');
    expect(formatTone({ tone: { type: 'color-code', value: 'CC1' } })).toBe('Color code CC1');
    expect(formatTone({ tone: null })).toBeNull();
  });
});

describe('formatLocation', () => {
  it('formats Pakistani and overseas locations', () => {
    expect(formatLocation(operator)).toBe('Islamabad, Islamabad Capital Territory');
    expect(
      formatLocation({
        city: 'Oslo',
        region: 'Oslo',
        country: 'Norway',
        countryCode: 'NO',
      }),
    ).toBe('Oslo, Oslo, Norway');
  });

  it('handles operators without a map position', () => {
    expect(formatOperatorLocation({ ...operator, location: null })).toBe(
      'Islamabad · location not mapped',
    );
  });
});

describe('formatRepeaterFrequencySummary', () => {
  it('prefers input frequency when available', () => {
    expect(formatRepeaterFrequencySummary(repeater)).toBe(
      '145.725 MHz · in 145.125 MHz',
    );
  });

  it('falls back to offset', () => {
    expect(
      formatRepeaterFrequencySummary({
        outputFrequencyMHz: 433.2,
        offsetMHz: 5,
      }),
    ).toBe('433.200 MHz · +5.000 MHz');
  });
});

describe('formatVerificationStatus', () => {
  it('labels all verification states', () => {
    expect(formatVerificationStatus('unverified')).toBe('Unverified listing');
    expect(formatVerificationStatus('maintainer-verified')).toBe('Maintainer verified');
    expect(formatVerificationStatus('pars-verified')).toBe('PARS verified');
  });
});

describe('formatFileSize', () => {
  it('formats bytes, kilobytes and megabytes', () => {
    expect(formatFileSize(900)).toBe('900 B');
    expect(formatFileSize(2048)).toBe('2 KB');
    expect(formatFileSize(1.5 * 1024 * 1024)).toBe('1.5 MB');
    expect(formatFileSize(-1)).toBe('Unknown size');
  });
});
