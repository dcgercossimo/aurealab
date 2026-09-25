import database from 'infra/database';
import email from 'infra/email';
import webserver from 'infra/webserver';

const EXPIRATION_TIME_IN_MILLISECONDS = 60 * 15 * 13000; // 15 minutes

async function create(userId) {
  const expiresAt = new Date(Date.now() + EXPIRATION_TIME_IN_MILLISECONDS);

  const newToken = await runInsertQuery(userId, expiresAt);
  return newToken;

  async function runInsertQuery(userId, expiresAt) {
    const results = await database.query({
      text: `
        INSERT INTO
          user_activation_tokens (user_id, expires_at)
        VALUES
          ($1, $2)
        RETURNING
          *
        ;`,
      values: [userId, expiresAt],
    });
    return results.rows[0];
  }
}

async function sendEmailToUser(user, activationToken) {
  await email.send({
    to: user.email,
    subject: 'Ativação de conta',
    text: `Olá, ${user.username}! Ative sua conta através do link abaixo.

${webserver.origin()}/cadastro/activar/${activationToken.id}

Atenciosamente,
Equipe Aurea Lab`,
  });
}

async function findOneValidById(id) {
  const results = await database.query({
    text: `
      SELECT
        *
      FROM
        user_activation_tokens
      WHERE
        id = $1
      AND
        used_at IS NULL
      AND
        expires_at > NOW()
      LIMIT
        1
      ;
    `,
    values: [id],
  });
  return results.rows[0];
}

const activation = {
  create,
  sendEmailToUser,
  findOneValidById,
};

export default activation;
