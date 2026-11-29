import fs from 'node:fs';
import vm from 'node:vm';

test('ranking agrega vendas, preserva desempate e mantém afiliados desconhecidos em conferência', () => {
  const source = fs.readFileSync('public/natal-entre-amigos/dashboard.js', 'utf8');
  const logic = source.slice(source.search(/function getStats\s*\(\)\s*\{/), source.search(/const rgb\s*=/));
  const context = {
    PARTICIPANTS: [
      { code: 'A', name: 'Pessoa A', team: 'T1', order: 0 },
      { code: 'B', name: 'Pessoa B', team: 'T2', order: 1 },
      { code: 'C', name: 'Pessoa C', team: 'T1', order: 2 },
    ],
    TEAM_NAMES: ['T1', 'T2', 'T3'],
    csvRows: [
      { name: 'NOME A', tickets: 5, orders: 2, revenue: 60 },
      { name: 'NOME A', tickets: 2, orders: 1, revenue: 24 },
      { name: 'NOME B', tickets: 7, orders: 1, revenue: 84 },
      { name: 'DESCONHECIDO', tickets: 3, orders: 1, revenue: 36 },
    ],
    aliasKeys: { 'NOME A': 'A', 'NOME B': 'B' },
    personalOverrides: {},
    norm: (name) => name.toUpperCase(),
  };
  const stats = vm.runInNewContext(`${logic}\ngetStats()`, context);
  expect(stats.tickets).toBe(17);
  expect(stats.assigned).toBe(14);
  expect(stats.unassigned).toBe(3);
  expect(stats.people.map((person) => person.code)).toEqual(['A', 'B', 'C']);
  expect(stats.sortedTeams.map((team) => team.name)).toEqual(['T1', 'T2', 'T3']);
  expect(stats.teams.T1.active).toBe(1);
  expect(stats.pending[0].tickets).toBe(3);
  context.personalOverrides.DESCONHECIDO = 'C';
  const linked = vm.runInNewContext(`${logic}\ngetStats()`, context);
  expect(linked.unassigned).toBe(0);
  expect(linked.pending).toHaveLength(0);
  expect(linked.teams.T1.tickets).toBe(10);
});
