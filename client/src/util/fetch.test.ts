// Copyright The Perses Authors
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import { fetch, FetchError, fetchJson, UserFriendlyError } from './fetch';

function jsonErrorResponse(body: unknown, status = 400): Response {
  return new Response(JSON.stringify(body), {
    status,
    statusText: 'Bad Request',
    headers: { 'content-type': 'application/json' },
  });
}

describe('fetch', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('returns the response when response.ok is true', async () => {
    const expected = new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(expected);

    const response = await fetch('https://example.com/api');
    expect(response).toBe(expected);
  });

  test('throws UserFriendlyError with json.error when json.error is a string', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonErrorResponse({ error: 'Invalid query' }, 400));

    await expect(fetch('https://example.com/api')).rejects.toThrow(new UserFriendlyError('Invalid query', 400));
  });

  test('throws UserFriendlyError with json.error.message when json.error is an object', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonErrorResponse({ error: { code: 'ResourceNotFound', message: 'Workspace not found' } }, 404),
    );

    await expect(fetch('https://example.com/api')).rejects.toThrow(new UserFriendlyError('Workspace not found', 404));
  });

  test('falls back to top-level string json.message when json.error is a non-string without message', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonErrorResponse({ error: { code: 'Unknown' }, message: 'Upstream failure' }, 502),
    );

    await expect(fetch('https://example.com/api')).rejects.toThrow(new UserFriendlyError('Upstream failure', 502));
  });

  test('falls back to response body text instead of [object Object] when json.error and json.message lack strings', async () => {
    const payload = { error: { code: 'UnknownError' }, message: { detail: 'nested' } };
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonErrorResponse(payload, 500));

    await expect(fetch('https://example.com/api')).rejects.toThrow(new UserFriendlyError(JSON.stringify(payload), 500));
  });

  test('falls back to response body text when JSON body is null or malformed', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(jsonErrorResponse(null, 500));
    await expect(fetch('https://example.com/api')).rejects.toThrow(new UserFriendlyError('null', 500));

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('Bad Gateway', {
        status: 502,
        headers: { 'content-type': 'application/json' },
      }),
    );
    await expect(fetch('https://example.com/api')).rejects.toThrow(new UserFriendlyError('Bad Gateway', 502));
  });

  test('throws FetchError when non-OK response has empty body', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 503, statusText: 'Unavailable' }));

    await expect(fetch('https://example.com/api')).rejects.toThrow(FetchError);
  });

  test('fetchJson parses JSON for ok responses', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ data: [1, 2] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    await expect(fetchJson<{ data: number[] }>('https://example.com/api')).resolves.toEqual({ data: [1, 2] });
  });
});
