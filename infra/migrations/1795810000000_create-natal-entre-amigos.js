exports.up = (pgm) => {
  pgm.createTable('natal_campaigns', {
    year: { type: 'integer', primaryKey: true },
    current_report_id: { type: 'uuid' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('current_timestamp') },
  });
  pgm.addConstraint('natal_campaigns', 'natal_campaign_year_check', 'CHECK (year >= 2026 AND year <= 9999)');
  pgm.createTable('natal_participants', {
    year: { type: 'integer', notNull: true },
    code: { type: 'varchar(20)', notNull: true },
    team: { type: 'varchar(50)', notNull: true },
    name: { type: 'varchar(200)', notNull: true },
    grade: { type: 'varchar(50)', notNull: true },
    position: { type: 'integer', notNull: true },
  });
  pgm.addConstraint('natal_participants', 'natal_participants_pk', 'PRIMARY KEY (year, code)');
  pgm.createTable('natal_aliases', {
    year: { type: 'integer', notNull: true },
    normalized_name: { type: 'varchar(200)', notNull: true },
    participant_code: { type: 'varchar(20)', notNull: true },
  });
  pgm.addConstraint('natal_aliases', 'natal_aliases_pk', 'PRIMARY KEY (year, normalized_name)');
  pgm.createTable('natal_reports', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    year: { type: 'integer', notNull: true },
    report_date: { type: 'date', notNull: true },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('current_timestamp') },
  });
  pgm.createTable('natal_report_rows', {
    report_id: { type: 'uuid', notNull: true },
    position: { type: 'integer', notNull: true },
    name: { type: 'varchar(200)', notNull: true },
    email: { type: 'varchar(254)', notNull: true },
    tickets: { type: 'integer', notNull: true },
    orders: { type: 'integer', notNull: true },
    revenue: { type: 'numeric(14,2)', notNull: true },
    commission: { type: 'numeric(14,2)', notNull: true },
  });
  pgm.addConstraint('natal_report_rows', 'natal_report_rows_pk', 'PRIMARY KEY (report_id, position)');
  pgm.sql('INSERT INTO natal_campaigns (year) VALUES (2026)');
};
exports.down = false;
