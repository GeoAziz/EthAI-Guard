const request = require('supertest');
const app = require('../src/server');
const { v4: uuidv4 } = require('uuid');

function data(response) {
  return response.body?.data ?? response.body;
}

describe('Drift monitoring endpoints', () => {
  const modelId = 'test-drift-model';

  it('returns the current model drift status', async () => {
    const response = await request(app).get(`/v1/drift/status/${modelId}`);

    expect(response.status).toBe(200);
    expect(data(response)).toMatchObject({
      model_id: modelId,
      current_status: 'unknown',
      critical_alerts: 0,
      warning_alerts: 0,
    });
  });

  it('returns snapshots for a model', async () => {
    const response = await request(app).get(`/v1/drift/snapshots/${modelId}`);

    expect(response.status).toBe(200);
    expect(data(response)).toMatchObject({
      model_id: modelId,
      count: 0,
      snapshots: [],
    });
  });

  it('returns alerts for a model', async () => {
    const response = await request(app).get(`/v1/drift/alerts/${modelId}`);

    expect(response.status).toBe(200);
    expect(data(response)).toMatchObject({
      model_id: modelId,
      count: 0,
      alerts: [],
    });
  });

  it('returns not found when resolving an unknown alert', async () => {
    const response = await request(app)
      .post(`/v1/drift/alerts/${uuidv4()}/resolve`)
      .send({ resolution_note: 'Test resolution' });

    expect(response.status).toBe(404);
  });
});
