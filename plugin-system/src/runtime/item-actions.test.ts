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

import type { SelectionItem } from '@perses-dev/components';
import type { Mock } from 'vitest';
import { vi } from 'vitest';

import type { WebhookAction } from '../components/ItemSelectionActionsOptionsEditor';
import { executeAction } from './item-actions';

function webhookAction(overrides: Partial<WebhookAction> = {}): WebhookAction {
  return {
    type: 'webhook',
    name: 'action',
    enabled: true,
    batchMode: 'individual',
    url: 'https://example.com/webhook',
    method: 'POST',
    contentType: 'json',
    headers: { 'X-Api-Key': 'webhook-key' },
    bodyTemplate: '{"ok":true}',
    ...overrides,
  };
}

function selection(...ids: string[]): Map<string, SelectionItem> {
  return new Map(ids.map((id) => [id, { id, data: {} }]));
}

function requestInits(fetchMock: Mock): RequestInit[] {
  return fetchMock.mock.calls.map((call) => call[1] as RequestInit);
}

// The URL, method and body of a webhook action come from the dashboard, so the request must not carry any credential of
// the user who triggers it: otherwise a webhook pointing at the host application itself acts with the privileges of that
// user, and a webhook pointing at a service of the dashboard author receives these credentials.
describe('executeAction (webhook)', () => {
  let globalFetch: Mock;

  beforeEach(() => {
    globalFetch = vi.fn().mockImplementation(() => Promise.resolve(new Response(null, { status: 200 })));
    vi.stubGlobal('fetch', globalFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(['individual', 'batch'] as const)(
    'sends the request without the credentials of the origin in %s mode',
    async (mode) => {
      const result = await executeAction({
        action: webhookAction({ batchMode: mode }),
        selectionMap: selection('id'),
        variableState: undefined,
        setActionStatus: vi.fn(),
      });

      expect(result.success).toBe(true);
      expect(globalFetch).toHaveBeenCalledTimes(1);
      expect(globalFetch).toHaveBeenCalledWith('https://example.com/webhook', {
        method: 'POST',
        headers: { 'X-Api-Key': 'webhook-key', 'Content-Type': 'application/json' },
        body: '{"ok":true}',
        credentials: 'omit',
      });
    },
  );

  it('sends every request of the individual mode without the credentials of the origin', async () => {
    await executeAction({
      action: webhookAction({ url: '/api/v1/globalrolebindings' }),
      selectionMap: selection('a', 'b', 'c'),
      variableState: undefined,
      setActionStatus: vi.fn(),
    });

    expect(globalFetch).toHaveBeenCalledTimes(3);
    expect(globalFetch.mock.calls.map((call) => call[0])).toEqual([
      '/api/v1/globalrolebindings',
      '/api/v1/globalrolebindings',
      '/api/v1/globalrolebindings',
    ]);
    expect(requestInits(globalFetch).map((init) => init.credentials)).toEqual(['omit', 'omit', 'omit']);
  });

  it.each(['individual', 'batch'] as const)(
    'does not send the request with the fetch function of the host application in %s mode',
    async (mode) => {
      // A host application can provide a fetch function that authenticates the request as the current user.
      const hostFetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) =>
        globalThis.fetch(input, {
          ...init,
          credentials: 'include',
          headers: { ...(init?.headers as Record<string, string>), Authorization: 'Bearer user-token' },
        }),
      );

      await executeAction({
        action: webhookAction({ batchMode: mode }),
        selectionMap: selection('id'),
        variableState: undefined,
        setActionStatus: vi.fn(),
        fetchFn: hostFetch,
      });

      expect(hostFetch).not.toHaveBeenCalled();
      expect(globalFetch).toHaveBeenCalledTimes(1);
      const [init] = requestInits(globalFetch);
      expect(init?.credentials).toBe('omit');
      expect(init?.headers).not.toHaveProperty('Authorization');
    },
  );
});
