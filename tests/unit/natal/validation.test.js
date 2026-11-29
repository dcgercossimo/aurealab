import { parseYear, validDate, normalize } from 'lib/natal/validation';
import { decodeReport } from 'lib/natal/csv';
import { decodeRoster } from 'lib/natal/roster';
import { ValidationError } from 'infra/errors';

const header = 'Nome,E-mail,Bilhetes vendidos,Total de pedidos,Valor total,Total de comissão';
const csv = `${header}\n"Pessoa, Exemplo",person@example.invalid,12,3,144.00,0.00`;
const roster = (people, aliases) =>
  `const PARTICIPANTS=${JSON.stringify(people)};\nconst ALIASES=${JSON.stringify(aliases)};\nconst TEAM_NAMES=['L1','L2','L3'];\nconst TEAM_META={'L1':{name:'Equipe 1',leader:'Líder 1'},'L2':{name:'Equipe 2',leader:'Líder 2'},'L3':{name:'Equipe 3',leader:'Líder 3'}};\n<nav class="tabs"><button data-view="geral"></button><button data-view="L1"></button><button data-view="L2"></button><button data-view="L3"></button></nav>`;
const people = [{ code: 'G1', team: 'L1', grade: 'CI', name: 'Pessoa Um' }];

test('valida ano e data incluindo ano bissexto', () => {
  expect(parseYear('2026')).toBe(2026);
  expect(validDate('2028-02-29', 2028)).toBe('2028-02-29');
  for (const value of ['2025', '20a6', '10000', '', null]) expect(() => parseYear(value)).toThrow(ValidationError);
  for (const value of ['2026-02-29', '2027-01-01', '2026-13-01', '', null])
    expect(() => validDate(value, 2026)).toThrow(ValidationError);
  expect(normalize('  Ána   da Silva ')).toBe('ANA DA SILVA');
});

test('lê CSV separado por vírgulas e por ponto e vírgula, com aspas e valores brasileiros', () => {
  expect(decodeReport(csv)).toEqual([
    { name: 'Pessoa, Exemplo', email: 'person@example.invalid', tickets: 12, orders: 3, revenue: 144, commission: 0 },
  ]);
  const brazilian =
    '\uFEFFNome;E-mail;Bilhetes vendidos;Total de pedidos;Valor total;Total de comissão\r\n"Pessoa ""Teste""";a@example.invalid;2;1;1.234,50;0,00\r\n';
  expect(decodeReport(brazilian)[0]).toEqual({
    name: 'Pessoa "Teste"',
    email: 'a@example.invalid',
    tickets: 2,
    orders: 1,
    revenue: 1234.5,
    commission: 0,
  });
});

test.each([
  null,
  '',
  header,
  'coluna\nvalor',
  `${header}\n"Pessoa,a@example.invalid,1,1,12,0`,
  `${header}\n"Pessoa"x,a@example.invalid,1,1,12,0`,
  `${header}\n,a@example.invalid,1,1,12,0`,
  `${header}\nPessoa,a@example.invalid,-1,1,12,0`,
  `${header}\nPessoa,a@example.invalid,1.5,1,12,0`,
  `${header}\nPessoa,a@example.invalid,2147483648,1,12,0`,
  `${header}\nPessoa,a@example.invalid,1,1,abc,0`,
  `${header}\nPessoa,a@example.invalid,,1,12,0`,
])('rejeita relatório incompleto ou malformado', (input) => {
  expect(() => decodeReport(input)).toThrow(ValidationError);
});

test('lê as equipes e valida vínculos sem executar o HTML', () => {
  expect(decodeRoster(roster(people, { 'Pessoa Exemplo': 'G1' }))).toEqual({
    teams: [
      { key: 'L1', name: 'Equipe 1', leader: 'Líder 1', position: 0, displayPosition: 0 },
      { key: 'L2', name: 'Equipe 2', leader: 'Líder 2', position: 1, displayPosition: 1 },
      { key: 'L3', name: 'Equipe 3', leader: 'Líder 3', position: 2, displayPosition: 2 },
    ],
    participants: [{ ...people[0], order: 0 }],
    aliases: { 'PESSOA EXEMPLO': 'G1' },
  });
});

test.each([
  'arquivo inválido',
  roster([], {}),
  roster(people, { outro: 'inexistente' }),
  roster([...people, ...people], {}),
  roster([{ ...people[0], team: 'Outra' }], {}),
  roster([...people, { ...people[0], code: 'G2' }], { João: 'G1', JOAO: 'G2' }),
  roster([{ ...people[0], name: '' }], {}),
])('rejeita equipes ou vínculos inválidos', (input) => expect(() => decodeRoster(input)).toThrow(ValidationError));
