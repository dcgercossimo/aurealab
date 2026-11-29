import database from 'infra/database';
import { NotFoundError, ValidationError } from 'infra/errors';
import { decodeReport } from 'lib/natal/csv';
import { decodeRoster } from 'lib/natal/roster';
import { normalize, parseYear, validDate, invalid } from 'lib/natal/validation';

async function transaction(callback, readOnly = false) {
  const client = await database.getNewClient();
  try {
    await client.query(readOnly ? 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY' : 'BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

async function findCampaign(client, year, lock = false) {
  const result = await client.query(
    `SELECT year, current_report_id FROM natal_campaigns WHERE year = $1${lock ? ' FOR UPDATE' : ''}`,
    [year],
  );
  if (!result.rows[0]) throw new NotFoundError({ message: 'Promoção não encontrada para este ano.' });
  return result.rows[0];
}

async function list() {
  const result = await database.query({ text: 'SELECT year FROM natal_campaigns ORDER BY year DESC' });
  return result.rows.map((row) => row.year);
}

async function create(yearInput) {
  const year = parseYear(yearInput);
  const result = await database.query({
    text: 'INSERT INTO natal_campaigns (year) VALUES ($1) ON CONFLICT DO NOTHING RETURNING year',
    values: [year],
  });
  if (!result.rows.length) invalid('Já existe uma promoção para este ano.');
  return year;
}

async function read(yearInput) {
  const year = parseYear(yearInput);
  return transaction(async (client) => {
    const campaign = await findCampaign(client, year);
    const teams = await client.query(
      'SELECT team_key AS key, name, leader, position, display_position AS "displayPosition" FROM natal_teams WHERE year = $1 ORDER BY position',
      [year],
    );
    const participants = await client.query(
      'SELECT code, team, grade, name, position AS "order" FROM natal_participants WHERE year = $1 ORDER BY position',
      [year],
    );
    const links = await client.query('SELECT normalized_name, participant_code FROM natal_aliases WHERE year = $1', [
      year,
    ]);
    const report = campaign.current_report_id
      ? await client.query(
          "SELECT to_char(report_date, 'YYYY-MM-DD') AS date FROM natal_reports WHERE id = $1 AND year = $2",
          [campaign.current_report_id, year],
        )
      : { rows: [] };
    if (campaign.current_report_id && !report.rows.length) throw new Error('Relatório atual não pertence à promoção.');
    const rows = campaign.current_report_id
      ? await client.query(
          'SELECT name, tickets, orders, revenue::float8 AS revenue FROM natal_report_rows WHERE report_id = $1 ORDER BY position',
          [campaign.current_report_id],
        )
      : { rows: [] };
    return {
      year,
      teams: teams.rows,
      participants: participants.rows,
      aliases: Object.fromEntries(links.rows.map((row) => [row.normalized_name, row.participant_code])),
      reportDate: report.rows[0]?.date || null,
      rows: rows.rows,
    };
  }, true);
}

async function importRoster(yearInput, html) {
  const year = parseYear(yearInput);
  const { teams, participants, aliases } = decodeRoster(html);
  return transaction(async (client) => {
    await findCampaign(client, year, true);
    const existing = await client.query('SELECT 1 FROM natal_participants WHERE year = $1 LIMIT 1', [year]);
    if (existing.rows.length) throw new ValidationError({ message: 'As equipes deste ano já foram cadastradas.' });
    for (const team of teams) {
      await client.query(
        'INSERT INTO natal_teams (year, team_key, name, leader, position, display_position) VALUES ($1, $2, $3, $4, $5, $6)',
        [year, team.key, team.name, team.leader, team.position, team.displayPosition],
      );
    }
    for (const person of participants) {
      await client.query(
        'INSERT INTO natal_participants (year, code, team, name, grade, position) VALUES ($1, $2, $3, $4, $5, $6)',
        [year, person.code, person.team, person.name, person.grade, person.order],
      );
    }
    for (const [name, code] of Object.entries(aliases)) {
      await client.query('INSERT INTO natal_aliases (year, normalized_name, participant_code) VALUES ($1, $2, $3)', [
        year,
        name,
        code,
      ]);
    }
    return { participants: participants.length, aliases: Object.keys(aliases).length };
  });
}

async function importReport(yearInput, csv, dateInput) {
  const year = parseYear(yearInput);
  const date = validDate(dateInput, year);
  const rows = decodeReport(csv);
  return transaction(async (client) => {
    await findCampaign(client, year, true);
    const report = await client.query('INSERT INTO natal_reports (year, report_date) VALUES ($1, $2) RETURNING id', [
      year,
      date,
    ]);
    const reportId = report.rows[0].id;
    for (let offset = 0; offset < rows.length; offset += 200) {
      const values = [];
      const groups = rows.slice(offset, offset + 200).map((row, index) => {
        const start = values.length;
        values.push(
          reportId,
          offset + index,
          row.name,
          row.email,
          row.tickets,
          row.orders,
          row.revenue,
          row.commission,
        );
        return `(${Array.from({ length: 8 }, (_, index) => `$${start + index + 1}`).join(', ')})`;
      });
      await client.query(
        `INSERT INTO natal_report_rows (report_id, position, name, email, tickets, orders, revenue, commission) VALUES ${groups.join(', ')}`,
        values,
      );
    }
    await client.query('UPDATE natal_campaigns SET current_report_id = $2 WHERE year = $1', [year, reportId]);
    return { count: rows.length, date };
  });
}

async function link(yearInput, nameInput, code) {
  const year = parseYear(yearInput);
  const name = normalize(nameInput);
  if (
    typeof nameInput !== 'string' ||
    !name ||
    name.length > 200 ||
    typeof code !== 'string' ||
    !/^[A-Za-z0-9_-]{1,20}$/.test(code)
  )
    invalid('Vínculo inválido.');
  return transaction(async (client) => {
    const campaign = await findCampaign(client, year, true);
    const person = await client.query('SELECT 1 FROM natal_participants WHERE year = $1 AND code = $2', [year, code]);
    if (!person.rows.length) invalid('O participante não pertence a esta promoção.');
    const rows = campaign.current_report_id
      ? await client.query('SELECT name FROM natal_report_rows WHERE report_id = $1', [campaign.current_report_id])
      : { rows: [] };
    if (!rows.rows.some((row) => normalize(row.name) === name)) invalid('O afiliado não pertence ao relatório atual.');
    await client.query(
      'INSERT INTO natal_aliases (year, normalized_name, participant_code) VALUES ($1, $2, $3) ON CONFLICT (year, normalized_name) DO UPDATE SET participant_code = EXCLUDED.participant_code',
      [year, name, code],
    );
    return { linked: true };
  });
}

const natal = { list, create, read, importRoster, importReport, link };
export default natal;
