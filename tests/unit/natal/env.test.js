import { mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import dotenv from 'dotenv';

function loadToken(dir, development) {
  const originalEnv = process.env;
  let token;
  try {
    process.env = { ...originalEnv, NODE_ENV: development ? 'development' : 'production' };
    delete process.env.NATAL_CSV_TOKEN;
    delete process.env.NATAL_CSV_TOKEN_DEVELOPMENT;
    delete process.env.__NEXT_PROCESSED_ENV;
    jest.isolateModules(() => {
      const { loadEnvConfig } = require('@next/env');
      loadEnvConfig(dir, development);
      token = process.env.NATAL_CSV_TOKEN;
    });
  } finally {
    process.env = originalEnv;
  }
  return token;
}

test('carrega o token privado pela configuração de desenvolvimento e o mantém ausente em produção', () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'natal-env-test-'));
  try {
    const config = dotenv.parse(readFileSync('.env.development'));
    expect(typeof config.NATAL_CSV_TOKEN).toBe('string');
    writeFileSync(join(tempDir, '.env.development'), `NATAL_CSV_TOKEN=${config.NATAL_CSV_TOKEN}\n`);
    const variable = 'NATAL_CSV_TOKEN_DEVELOPMENT';
    writeFileSync(join(tempDir, '.env.development.local'), `${variable}=token-ficticio\n`);
    expect(loadToken(tempDir, true)).toBe('token-ficticio');
    expect(loadToken(tempDir, false)).toBeUndefined();
    unlinkSync(join(tempDir, '.env.development.local'));
    expect(loadToken(tempDir, true)).toBe('');
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
});
