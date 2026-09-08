import database from 'infra/database';
import email from 'infra/email';
import webserver from 'infra/webserver';

const EXPIRATION_TIME_IN_MILLISECONDS = 60 * 15 * 1000; // 15 minutes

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

${webserver.origin()}/new-account/activate/${activationToken.id}

Atenciosamente,
Equipe Aurea Lab`,
  });
}

async function findOneByUserId(userId) {
  const results = await database.query({
    text: `
      SELECT
        *
      FROM
        user_activation_tokens
      WHERE
        user_id = $1
      ;
    `,
    values: [userId],
  });
  return results.rows[0];
}

const activation = {
  create,
  sendEmailToUser,
  findOneByUserId,
};

export default activation;
