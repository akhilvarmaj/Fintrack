/**
 * Privacy & security sanitization helpers for diagnostic logs and Gemini reports.
 * Never allows raw secrets, PINs, API keys, bank details, or document contents to leak.
 */

const SECRET_KEY_VALUE_REGEX =
  /(\b(?:pin|masterPassword|password|passcode|secret|apiKey|api_key|token|auth|authorization|cookie|session|credential)\b\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi;

const KNOWN_KEY_PREFIX_REGEX =
  /\b(?:AIza[0-9A-Za-z\-_]{20,}|sk-[0-9A-Za-z\-_]{16,}|ghp_[0-9A-Za-z]{20,}|Bearer\s+[A-Za-z0-9\-._~+/]+=*)\b/gi;

const EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

const PHONE_REGEX = /(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{3,5}\)?[\s-]?)\d{3,5}[\s-]?\d{3,5}\b/g;

// Long digit sequences (bank account numbers, card numbers, Aadhaar, etc. >= 9 digits)
const ACCOUNT_OR_CARD_REGEX = /\b(?:\d[\s-]?){9,19}\b/g;

// UPI handles (e.g. name@okaxis, 9876543210@ybl)
const UPI_REGEX = /\b[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}\b/g;

// Base64 data URLs (prevent document binaries or huge encoded blobs inside logs/prompts)
const BASE64_DATA_URL_REGEX = /data:[a-zA-Z0-9/+.-]+;base64,[A-Za-z0-9+/=]{32,}/g;

export interface MaskOptions {
  maskPersonalIdentifiers?: boolean;
  maskFinancialDescriptions?: boolean;
}

export function maskSensitiveText(
  input: string | undefined | null,
  options: MaskOptions = { maskPersonalIdentifiers: true, maskFinancialDescriptions: false }
): string {
  if (!input) return '';
  let text = String(input);

  // Always redact credentials, keys, tokens, PINs, and embedded base64 blobs
  text = text.replace(BASE64_DATA_URL_REGEX, '[REDACTED_BINARY_DATA]');
  text = text.replace(SECRET_KEY_VALUE_REGEX, '$1[REDACTED]');
  text = text.replace(KNOWN_KEY_PREFIX_REGEX, '[REDACTED_TOKEN]');

  if (options.maskPersonalIdentifiers !== false) {
    text = text.replace(EMAIL_REGEX, '[REDACTED_EMAIL]');
    text = text.replace(UPI_REGEX, '[REDACTED_UPI]');
    text = text.replace(ACCOUNT_OR_CARD_REGEX, (match) => {
      // Preserve YYYY-MM-DD dates or short IDs with hyphens like ISS-20261212-1234
      if (/^\d{4}-\d{2}-\d{2}$/.test(match.trim())) return match;
      const digitsOnly = match.replace(/\D/g, '');
      if (digitsOnly.length < 9) return match;
      return `[REDACTED_ID_${digitsOnly.slice(-2).padStart(digitsOnly.length, '*')}]`;
    });
    text = text.replace(PHONE_REGEX, (match) => {
      const digitsOnly = match.replace(/\D/g, '');
      // Avoid masking normal currency numbers under 10 digits or YYYY-MM-DD dates
      if (/^\d{4}-\d{2}-\d{2}$/.test(match.trim())) return match;
      if (digitsOnly.length < 10) return match;
      return '[REDACTED_PHONE]';
    });
  }

  return text;
}

export function sanitizeStackTrace(stack: string | undefined | null): string | undefined {
  if (!stack) return undefined;
  const masked = maskSensitiveText(stack, { maskPersonalIdentifiers: true });
  return masked
    .split('\n')
    .slice(0, 18)
    .join('\n')
    .slice(0, 3000);
}

export function sanitizeMetadata(
  meta: Record<string, unknown> | undefined
): Record<string, string | number | boolean | null> | undefined {
  if (!meta || typeof meta !== 'object') return undefined;
  const result: Record<string, string | number | boolean | null> = {};
  const sensitiveKeyPattern =
    /(pin|password|passcode|secret|token|key|auth|cookie|session|filedata|bank|account|upi|phone|email|notes|description)/i;

  for (const [k, v] of Object.entries(meta)) {
    if (sensitiveKeyPattern.test(k)) {
      result[k] = '[REDACTED]';
      continue;
    }
    if (v === null || typeof v === 'number' || typeof v === 'boolean') {
      result[k] = v;
    } else if (typeof v === 'string') {
      result[k] = maskSensitiveText(v, { maskPersonalIdentifiers: true }).slice(0, 300);
    } else if (Array.isArray(v)) {
      result[k] = `[Array(${v.length})]`;
    } else {
      result[k] = '[Object]';
    }
  }
  return result;
}

export function isSafeImageDataUrl(url: string | undefined): boolean {
  if (!url) return false;
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(url.trim());
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
