import { invalid, normalize } from './validation';

export function decodeRoster(html) {
  if (typeof html !== 'string' || html.length > 1000000) invalid('Arquivo de equipes inválido ou maior que 1 MB.');
  let participants, aliases, teamOrder, meta, displayOrder;
  try {
    const peopleMatch = html.match(/^const PARTICIPANTS=(.*);\s*$/m);
    const aliasesMatch = html.match(/^const ALIASES=(.*);\s*$/m);
    participants = JSON.parse(peopleMatch[1]);
    aliases = JSON.parse(aliasesMatch[1]);
    const names = html.match(/^const TEAM_NAMES=\[([^\]]+)\];\s*$/m)[1];
    teamOrder = [...names.matchAll(/'([^']+)'/g)].map((match) => match[1]);
    const metaText = html.match(/^const TEAM_META=\{(.*)\};\s*$/m)[1];
    meta = [...metaText.matchAll(/'([^']+)':\{name:'([^']+)',leader:'([^']+)'\}/g)];
    const nav = html.match(/<nav class="tabs"[^>]*>([\s\S]*?)<\/nav>/)[1];
    displayOrder = [...nav.matchAll(/data-view="([^"]+)"/g)].map((match) => match[1]).filter((key) => key !== 'geral');
  } catch (_) {
    invalid('O arquivo não contém a lista de participantes e os vínculos esperados.');
  }
  if (
    !Array.isArray(participants) ||
    !participants.length ||
    participants.length > 1000 ||
    !aliases ||
    Array.isArray(aliases) ||
    typeof aliases !== 'object'
  ) {
    invalid('A lista de participantes ou vínculos é inválida.');
  }
  if (
    teamOrder.length !== 3 ||
    teamOrder.some((key, position) => teamOrder.indexOf(key) !== position) ||
    meta.length !== 3 ||
    displayOrder.length !== 3 ||
    displayOrder.some((key, position) => displayOrder.indexOf(key) !== position)
  ) {
    invalid('O arquivo deve conter três equipes válidas.');
  }
  const teams = teamOrder.map((key, position) => {
    const found = meta.find((item) => item[1] === key);
    const displayPosition = displayOrder.indexOf(key);
    if (
      !found ||
      displayPosition < 0 ||
      key.length > 50 ||
      !found[2].trim() ||
      found[2].length > 50 ||
      !found[3].trim() ||
      found[3].length > 100
    ) {
      invalid('Os dados das equipes são inválidos.');
    }
    return { key, name: found[2].trim(), leader: found[3].trim(), position, displayPosition };
  });
  const codes = [];
  const people = participants.map((person, order) => {
    if (
      !person ||
      typeof person.code !== 'string' ||
      !/^[A-Za-z0-9_-]{1,20}$/.test(person.code) ||
      codes.includes(person.code) ||
      !teamOrder.includes(person.team) ||
      typeof person.name !== 'string' ||
      !person.name.trim() ||
      person.name.length > 200 ||
      typeof person.grade !== 'string' ||
      !person.grade.trim() ||
      person.grade.length > 50
    ) {
      invalid('A lista de participantes contém dados inválidos ou códigos repetidos.');
    }
    codes.push(person.code);
    return { code: person.code, team: person.team, name: person.name.trim(), grade: person.grade.trim(), order };
  });
  const links = Object.create(null);
  for (const [name, code] of Object.entries(aliases)) {
    const key = normalize(name);
    if (!key || key.length > 200 || !codes.includes(code) || (Object.hasOwn(links, key) && links[key] !== code))
      invalid('Um vínculo de afiliado é inválido ou repetido.');
    links[key] = code;
  }
  return { teams, participants: people, aliases: links };
}
