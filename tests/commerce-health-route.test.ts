import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { GET } from '../app/api/health/commerce/route.ts';

const originalBackendUrl = process.env.MEDUSA_BACKEND_URL;
const originalFetch = globalThis.fetch;

afterEach(() => {
  if (originalBackendUrl === undefined) {
    delete process.env.MEDUSA_BACKEND_URL;
  } else {
    process.env.MEDUSA_BACKEND_URL = originalBackendUrl;
  }
  globalThis.fetch = originalFetch;
});

describe('commerce health route', () => {
  it('reports missing backend configuration without making a request', async () => {
    delete process.env.MEDUSA_BACKEND_URL;
    globalThis.fetch = async () => {
      throw new Error('fetch should not be called');
    };

    const response = await GET();

    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {
      service: 'commerce',
      status: 'not_configured',
    });
  });

  it('proxies the commerce health check and returns only the service status', async () => {
    process.env.MEDUSA_BACKEND_URL = 'https://commerce.example.test/base';
    globalThis.fetch = async (input) => {
      assert.equal(String(input), 'https://commerce.example.test/health');
      return Response.json({ status: 'ok', internalDetails: 'not forwarded' });
    };

    const response = await GET();

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      service: 'commerce',
      status: 'available',
    });
  });

  it('returns a generic unavailable response when the backend fails', async () => {
    process.env.MEDUSA_BACKEND_URL = 'https://commerce.example.test';
    globalThis.fetch = async () => {
      throw new Error('private upstream detail');
    };

    const response = await GET();

    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {
      service: 'commerce',
      status: 'unavailable',
    });
  });
});
