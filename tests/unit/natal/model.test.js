import natal from 'models/natal';
import database from 'infra/database';
import { NotFoundError, ValidationError } from 'infra/errors';

jest.mock('infra/database', () => ({ query: jest.fn(), getNewClient: jest.fn() }));
const html = `const PARTICIPANTS=[{"code":"G1","team":"L1","grade":"CI","name":"Pessoa"}];\nconst ALIASES={"Nome":"G1"};\nconst TEAM_NAMES=['L1','L2','L3'];\nconst TEAM_META={'L1':{name:'Um',leader:'Líder 1'},'L2':{name:'Dois',leader:'Líder 2'},'L3':{name:'Três',leader:'Líder 3'}};\n<nav class="tabs"><button data-view="geral"></button><button data-view="L1"></button><button data-view="L2"></button><button data-view="L3"></button></nav>`;
const csv =
  'Nome,E-mail,Bilhetes vendidos,Total de pedidos,Valor total,Total de comissão\nNome,a@example.invalid,3,1,36.00,0.00';
let client;
beforeEach(() => {
  database.query.mockReset();
  database.getNewClient.mockReset();
  client = { query: jest.fn(), end: jest.fn().mockResolvedValue() };
  client.query.mockImplementation(async (sql) => {
    if (sql.includes('SELECT year, current_report_id'))
      return { rows: [{ year: 2026, current_report_id: 'report-1' }] };
    if (sql.includes('SELECT team_key AS key'))
      return { rows: [{ key: 'L1', name: 'Um', leader: 'Líder 1', position: 0, displayPosition: 0 }] };
    if (sql.includes('SELECT code, team')) return { rows: [{ code: 'G1', name: 'Pessoa' }] };
    if (sql.includes('SELECT normalized_name')) return { rows: [{ normalized_name: 'NOME', participant_code: 'G1' }] };
    if (sql.includes('SELECT to_char')) return { rows: [{ date: '2026-11-10' }] };
    if (sql.includes('SELECT name, tickets')) return { rows: [{ name: 'Nome', tickets: 3, orders: 1, revenue: 36 }] };
    if (sql.includes('SELECT name FROM')) return { rows: [{ name: 'Nome' }] };
    if (sql.includes('SELECT 1 FROM natal_participants WHERE year = $1 AND code')) return { rows: [{}] };
    if (sql.includes('SELECT 1 FROM natal_participants')) return { rows: [] };
    if (sql.includes('INSERT INTO natal_reports')) return { rows: [{ id: 'report-new' }] };
    return { rows: [] };
  });
  database.getNewClient.mockResolvedValue(client);
});

test('lista anos cadastrados', async () => {
  database.query.mockResolvedValueOnce({ rows: [{ year: 2026 }] });
  await expect(natal.list()).resolves.toEqual([2026]);
});

test('lê o relatório e os vínculos em uma visão consistente', async () => {
  const result = await natal.read(2026);
  expect(result).toEqual({
    year: 2026,
    teams: [{ key: 'L1', name: 'Um', leader: 'Líder 1', position: 0, displayPosition: 0 }],
    participants: [{ code: 'G1', name: 'Pessoa' }],
    aliases: { NOME: 'G1' },
    reportDate: '2026-11-10',
    rows: [{ name: 'Nome', tickets: 3, orders: 1, revenue: 36 }],
  });
  expect(client.query).toHaveBeenCalledWith('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  expect(client.end).toHaveBeenCalled();
});

test('cria equipes, relatório e vínculo dentro de transações', async () => {
  await expect(natal.importRoster(2026, html)).resolves.toEqual({ participants: 1, aliases: 1 });
  await expect(natal.importReport(2026, csv, '2026-11-10')).resolves.toEqual({ count: 1, date: '2026-11-10' });
  await expect(natal.link(2026, 'Nome', 'G1')).resolves.toEqual({ linked: true });
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('UPDATE natal_campaigns'), [2026, 'report-new']);
  expect(client.query).toHaveBeenCalledWith('COMMIT');
});

test('falhas preservam dados e encerram a conexão', async () => {
  client.query.mockImplementationOnce(async () => ({ rows: [] })).mockImplementationOnce(async () => ({ rows: [] }));
  await expect(natal.read(2026)).rejects.toThrow(NotFoundError);
  expect(client.query).toHaveBeenCalledWith('ROLLBACK');
  expect(client.end).toHaveBeenCalled();
});

test('não aceita substituir equipes ou vincular participante e afiliado inexistentes', async () => {
  const original = client.query.getMockImplementation();
  client.query.mockImplementation(async (sql, params) =>
    sql.includes('SELECT 1 FROM natal_participants') ? { rows: [{}] } : original(sql, params),
  );
  await expect(natal.importRoster(2026, html)).rejects.toThrow(ValidationError);
  client.query.mockImplementation(async (sql, params) =>
    sql.includes('SELECT 1 FROM natal_participants') ? { rows: [] } : original(sql, params),
  );
  await expect(natal.link(2026, 'Nome', 'G1')).rejects.toThrow(ValidationError);
  client.query.mockImplementation(async (sql, params) =>
    sql.includes('SELECT name FROM') ? { rows: [] } : original(sql, params),
  );
  await expect(natal.link(2026, 'Nome', 'G1')).rejects.toThrow(ValidationError);
  await expect(natal.link(2026, '', 'G1')).rejects.toThrow(ValidationError);
});

test('campanha sem relatório não acessa linhas; referência inconsistente falha', async () => {
  const original = client.query.getMockImplementation();
  client.query.mockImplementation(async (sql, params) =>
    sql.includes('SELECT year, current_report_id')
      ? { rows: [{ year: 2026, current_report_id: null }] }
      : original(sql, params),
  );
  expect((await natal.read(2026)).rows).toEqual([]);
  client.query.mockImplementation(async (sql, params) =>
    sql.includes('SELECT to_char') ? { rows: [] } : original(sql, params),
  );
  await expect(natal.read(2026)).rejects.toThrow('Relatório atual não pertence à promoção');
});

test('grava relatórios grandes em lotes sem perder a ordem', async () => {
  const header = csv.split('\n')[0];
  const rows = Array.from({ length: 201 }, (_, index) => `Pessoa ${index},p@example.invalid,1,1,12.00,0.00`);
  await expect(natal.importReport(2026, [header, ...rows].join('\n'), '2026-11-10')).resolves.toEqual({
    count: 201,
    date: '2026-11-10',
  });
  const inserts = client.query.mock.calls.filter(([sql]) => sql.includes('INSERT INTO natal_report_rows'));
  expect(inserts).toHaveLength(2);
  expect(inserts[0][1]).toHaveLength(1600);
  expect(inserts[1][1][1]).toBe(200);
});
