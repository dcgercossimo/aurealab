import first from 'infra/migrations/1795810000000_create-natal-entre-amigos';
import teams from 'infra/migrations/1795810000001_create-natal-teams';

test('cria as tabelas da promoção e a campanha inicial sem chaves estrangeiras físicas', () => {
  const pgm = { createTable: jest.fn(), addConstraint: jest.fn(), sql: jest.fn(), func: jest.fn((value) => value) };
  first.up(pgm);
  teams.up(pgm);
  expect(pgm.createTable.mock.calls.map(([name]) => name)).toEqual([
    'natal_campaigns',
    'natal_participants',
    'natal_aliases',
    'natal_reports',
    'natal_report_rows',
    'natal_teams',
  ]);
  expect(pgm.sql).toHaveBeenCalledWith('INSERT INTO natal_campaigns (year) VALUES (2026)');
  expect(JSON.stringify(pgm.createTable.mock.calls)).not.toMatch(/references|foreign/i);
  expect(JSON.stringify(pgm.addConstraint.mock.calls)).not.toMatch(/foreign/i);
  expect(first.down).toBe(false);
  expect(teams.down).toBe(false);
});
