import database from 'infra/database';
import email from 'infra/email';
import webserver from 'infra/webserver';
import user from './user';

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

async function markTokenAsUsed(activationTokenId) {
  const usedActivationToken = await runUpdateQuery(activationTokenId);
  return usedActivationToken;

  async function runUpdateQuery(activationTokenId) {
    const results = await database.query({
      text: `
        UPDATE
          user_activation_tokens
        SET
          used_at = timezone('UTC', now()),
          updated_at = timezone('UTC', now())
        WHERE
          id = $1
        RETURNING
          *
        ;`,
      values: [activationTokenId],
    });
    return results.rows[0];
  }
}

async function activateUserByUserId(userId) {
  const activatedUser = await user.setFeatures(userId, ['create:session']);
  return activatedUser;
}

const activation = {
  create,
  sendEmailToUser,
  findOneValidById,
  markTokenAsUsed,
  activateUserByUserId,
};

export default activation;
