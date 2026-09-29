import webserver from 'infra/webserver';
import activation from 'models/activation';
import user from 'models/user';
import orchestrator from 'tests/orchestrator.js';

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
  await orchestrator.deleteAllEmails();
});

describe('Use Case Auth Registration Flow (all successful)', () => {
  let createUserResponseBody;
  let activationTokenId;

  test('create user account', async () => {
    const resp = await fetch('http://localhost:3000/api/v1/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username: 'AuthRegistrationFlow',
        email: 'auth.registration.flow@aurealab.com.br',
        password: '123456',
      }),
    });
    expect(resp.status).toBe(201);

    createUserResponseBody = await resp.json();
    expect(createUserResponseBody).toEqual({
      id: createUserResponseBody.id,
      username: 'AuthRegistrationFlow',
      email: 'auth.registration.flow@aurealab.com.br',
      features: ['read:activation_token'],
      password: createUserResponseBody.password,
      created_at: createUserResponseBody.created_at,
      updated_at: createUserResponseBody.updated_at,
    });
  });

  test('Recieve activation e-mail', async () => {
    const lastEmail = await orchestrator.getLastEmail();
    activationTokenId = await orchestrator.extractUUID(lastEmail);
    expect(lastEmail.text).toContain(`${webserver.origin()}/cadastro/activar/${activationTokenId}`);
    expect(lastEmail.sender).toBe('<contato@aurealab.com.br>');
    expect(lastEmail.recipients[0]).toBe('<auth.registration.flow@aurealab.com.br>');
    expect(lastEmail.subject).toBe('Ativação de conta');
    expect(lastEmail.text).toContain('AuthRegistrationFlow');

    const activationToken = await activation.findOneValidById(activationTokenId);
    expect(activationToken.user_id).toBe(createUserResponseBody.id);
    expect(Date.parse(activationToken.used_at)).toBeNaN();
  });

  test('Activate account', async () => {
    const activationResponse = await fetch(`http://localhost:3000/api/v1/activations/${activationTokenId}`, {
      method: 'PATCH',
    });
    expect(activationResponse.status).toBe(200);

    const activationResponseBody = await activationResponse.json();
    expect(activationResponseBody.used_at).not.toBeNaN();

    const activatedUser = await user.readOneByUsername('AuthRegistrationFlow');
    expect(activatedUser.features).toEqual(['create:session']);
  });

  test('Login', () => {});

  test('Get user information', async () => {});
});
