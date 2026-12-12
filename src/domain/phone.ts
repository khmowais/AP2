const COUNTRY_CALLING_CODES: Record<string, string> = {
  PK: '92',
  NO: '47',
  CA: '1',
  US: '1',
  GB: '44',
  AE: '971',
  SA: '966',
  AU: '61',
  IN: '91',
};

/**
 * Converts a stored phone number to international digits.
 *
 * Accepts local Pakistani formats (0300…), international formats (+92…, 0092…)
 * and other country codes. Returns null when the number cannot be interpreted.
 */
export function toInternationalDigits(
  phone: string,
  countryCode: string,
): string | null {
  const trimmed = phone.trim();
  if (trimmed.length === 0) return null;

  let digits = trimmed.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;

  if (trimmed.startsWith('+')) {
    return digits;
  }
  if (trimmed.startsWith('00')) {
    digits = digits.slice(2);
    return digits.length >= 7 ? digits : null;
  }

  const callingCode = COUNTRY_CALLING_CODES[countryCode];
  if (!callingCode) {
    return digits.length >= 7 ? digits : null;
  }

  if (digits.startsWith(callingCode) && digits.length >= callingCode.length + 7) {
    return digits;
  }
  if (digits.startsWith('0')) {
    const national = digits.replace(/^0+/, '');
    return national.length >= 6 ? `${callingCode}${national}` : null;
  }

  return `${callingCode}${digits}`;
}

/** `tel:` URI for the dialler. */
export function toDialUri(phone: string, countryCode: string): string | null {
  const digits = toInternationalDigits(phone, countryCode);
  return digits ? `tel:+${digits}` : null;
}

/** WhatsApp click-to-chat URI using the international number. */
export function toWhatsAppUri(phone: string, countryCode: string): string | null {
  const digits = toInternationalDigits(phone, countryCode);
  return digits ? `https://wa.me/${digits}` : null;
}

/** Keep the stored grouping for display; trim only. */
export function formatPhoneNumber(phone: string): string {
  return phone.trim();
}
