import { createHash, timingSafeEqual } from 'node:crypto';

export function checkCsvToken(provided) {
  const configured = process.env.NATAL_CSV_TOKEN;
  if (!configured) return 'unconfigured';
  if (typeof provided !== 'string' || !provided) return 'invalid';
  const expectedHash = createHash('sha256').update(configured).digest();
  const providedHash = createHash('sha256').update(provided).digest();
  return timingSafeEqual(expectedHash, providedHash) ? 'valid' : 'invalid';
}
