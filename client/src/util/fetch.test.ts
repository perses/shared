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

import { fetch, UserFriendlyError } from './fetch';

function jsonResponse(body: unknown, status = 400): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function stubFetch(makeResponse: () => Response): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => makeResponse()),
  );
}

describe('fetch', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('throws a UserFriendlyError with the string error from a JSON body', async () => {
    stubFetch(() => jsonResponse({ error: 'something went wrong' }));

    await expect(fetch('/api')).rejects.toThrow(UserFriendlyError);
    await expect(fetch('/api')).rejects.toThrow('something went wrong');
  });

  test('throws a UserFriendlyError with the message of an object-shaped error', async () => {
    stubFetch(() => jsonResponse({ error: { code: 'BadRequest', message: 'invalid panel' } }));

    await expect(fetch('/api')).rejects.toThrow(UserFriendlyError);
    await expect(fetch('/api')).rejects.toThrow('invalid panel');
    await expect(fetch('/api')).rejects.not.toThrow('[object Object]');
  });

  test('falls back to the top-level message when the error object has no message', async () => {
    stubFetch(() => jsonResponse({ error: { code: 'BadRequest' }, message: 'request failed' }));

    await expect(fetch('/api')).rejects.toThrow(UserFriendlyError);
    await expect(fetch('/api')).rejects.toThrow('request failed');
  });

  test('falls back to the body text when the JSON message is not a string', async () => {
    stubFetch(() => jsonResponse({ message: 42 }));

    await expect(fetch('/api')).rejects.toThrow(UserFriendlyError);
    await expect(fetch('/api')).rejects.toThrow('{"message":42}');
  });

  test('throws a UserFriendlyError with the body text for non-JSON error responses', async () => {
    stubFetch(
      () =>
        new Response('server exploded', {
          status: 500,
          headers: { 'content-type': 'text/plain' },
        }),
    );

    await expect(fetch('/api')).rejects.toThrow(UserFriendlyError);
    await expect(fetch('/api')).rejects.toThrow('server exploded');
  });

  test('returns the response untouched for ok responses', async () => {
    stubFetch(() => jsonResponse({ data: 'ok' }, 200));

    const response = await fetch('/api');

    expect(response.ok).toBe(true);
    expect(response.status).toBe(200);
  });

  test('does not throw a TypeError when the JSON body is null', async () => {
    stubFetch(() => jsonResponse(null));

    await expect(fetch('/api')).rejects.toThrow(UserFriendlyError);
    await expect(fetch('/api')).rejects.not.toThrow(TypeError);
  });
});
