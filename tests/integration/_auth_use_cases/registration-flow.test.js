import orchestrator from 'tests/orchestrator.js';

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
  await orchestrator.deleteAllEmails();
});

describe('Use Case Auth Registration Flow (all successful)', () => {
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

    const responseBody = await resp.json();
    expect(responseBody).toEqual({
      id: responseBody.id,
      username: 'AuthRegistrationFlow',
      email: 'auth.registration.flow@aurealab.com.br',
      features: ['read:activation_token'],
      password: responseBody.password,
      created_at: responseBody.created_at,
      updated_at: responseBody.updated_at,
    });
  });
});
