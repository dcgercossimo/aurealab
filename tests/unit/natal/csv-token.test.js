import { checkCsvToken } from 'lib/natal/csv-token';
const previous = process.env.NATAL_CSV_TOKEN;
afterAll(() => {
  if (previous === undefined) delete process.env.NATAL_CSV_TOKEN;
  else process.env.NATAL_CSV_TOKEN = previous;
});

test('valida o token do CSV sem depender de sessão', () => {
  delete process.env.NATAL_CSV_TOKEN;
  expect(checkCsvToken('exemplo')).toBe('unconfigured');
  process.env.NATAL_CSV_TOKEN = 'exemplo';
  expect(checkCsvToken()).toBe('invalid');
  expect(checkCsvToken('')).toBe('invalid');
  expect(checkCsvToken('EXEMPLO')).toBe('invalid');
  expect(checkCsvToken('exemplo')).toBe('valid');
});
