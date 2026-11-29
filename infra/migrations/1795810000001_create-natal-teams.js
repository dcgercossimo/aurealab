exports.up = (pgm) => {
  pgm.createTable('natal_teams', {
    year: { type: 'integer', notNull: true },
    team_key: { type: 'varchar(50)', notNull: true },
    name: { type: 'varchar(50)', notNull: true },
    leader: { type: 'varchar(100)', notNull: true },
    position: { type: 'integer', notNull: true },
    display_position: { type: 'integer', notNull: true },
  });
  pgm.addConstraint('natal_teams', 'natal_teams_pk', 'PRIMARY KEY (year, team_key)');
};
exports.down = false;
