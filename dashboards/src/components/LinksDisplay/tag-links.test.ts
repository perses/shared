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

import type { DashboardSummary } from '@perses-dev/client';
import { describe, expect, it } from 'vitest';

import { isDashboardLinkValid, isTagLink, normalizeDashboardLink } from './dashboard-link';
import { appendLinkState, linkKeys, tagLinkTargets } from './tag-links';

const summaries: DashboardSummary[] = [
  { metadata: { name: 'current', project: 'demo' }, displayName: 'Current' },
  { metadata: { name: 'service-detail', project: 'demo' }, displayName: 'Service detail' },
  { metadata: { name: 'billing', project: 'demo' } },
];

describe('linkKeys', () => {
  it('separates tag links that share a name and tags', () => {
    const keys = linkKeys([
      { name: 'Traffic', tags: ['production'], keepTime: true, targetBlank: false },
      { name: 'Traffic', tags: ['production'], keepTime: false, targetBlank: true },
    ]).map((item) => item.key);

    expect(new Set(keys).size).toBe(2);
  });

  it('separates identical URL links', () => {
    const keys = linkKeys([
      { name: 'Docs', url: 'https://perses.dev' },
      { name: 'Docs', url: 'https://perses.dev' },
    ]).map((item) => item.key);

    expect(keys[0]).not.toBe(keys[1]);
  });
});

describe('tagLinkTargets', () => {
  it('drops the current dashboard and sorts by label', () => {
    expect(tagLinkTargets(summaries, { project: 'demo', name: 'current' }).map((target) => target.name)).toEqual([
      'billing',
      'service-detail',
    ]);
  });

  it('uses the display name, then the resource name', () => {
    expect(tagLinkTargets(summaries, { project: 'demo', name: 'current' })).toEqual([
      { project: 'demo', name: 'billing', label: 'billing' },
      { project: 'demo', name: 'service-detail', label: 'Service detail' },
    ]);
  });

  it('keeps a dashboard that has the same name in another project', () => {
    const elsewhere: DashboardSummary = { metadata: { name: 'current', project: 'other' }, displayName: 'Current' };
    expect(tagLinkTargets([elsewhere], { project: 'demo', name: 'current' })).toEqual([
      { project: 'other', name: 'current', label: 'Current' },
    ]);
  });
});

describe('appendLinkState', () => {
  it('copies the time range and every current variable onto a URL', () => {
    expect(
      appendLinkState('https://example.com/runbook?page=1#section', {
        keepTime: true,
        includeVariables: true,
        timeRange: { pastDuration: '1h' },
        variables: {
          region: { value: 'eu' },
          env: { value: 'production' },
          empty: { value: '' },
        },
      }),
    ).toBe('https://example.com/runbook?page=1&start=1h&var-env=production&var-region=eu#section');
  });

  it('appends time without rewriting the original query', () => {
    expect(
      appendLinkState('https://example.com/runbook?a=b%20c&flag#section', {
        keepTime: true,
        includeVariables: false,
        timeRange: { pastDuration: '1h' },
      }),
    ).toBe('https://example.com/runbook?a=b%20c&flag&start=1h#section');
  });

  it('keeps a query name that is not valid percent-encoding', () => {
    expect(
      appendLinkState('https://example.com/runbook?a%=1', {
        keepTime: true,
        includeVariables: false,
        timeRange: { pastDuration: '1h' },
      }),
    ).toBe('https://example.com/runbook?a%=1&start=1h');
  });

  it('drops a stale end when the range is relative', () => {
    expect(
      appendLinkState('https://example.com/runbook?start=1h&end=2h', {
        keepTime: true,
        includeVariables: false,
        timeRange: { pastDuration: '30m' },
      }),
    ).toBe('https://example.com/runbook?start=30m');
  });

  it('encodes a multi-value variable and a value that contains a space', () => {
    expect(
      appendLinkState('/projects/demo/dashboards/service', {
        keepTime: false,
        includeVariables: true,
        variables: {
          q: { value: 'a b' },
          env: { value: ['prod', 'staging'] },
        },
      }),
    ).toBe('/projects/demo/dashboards/service?var-env=prod%2Cstaging&var-q=a+b');
  });

  it('replaces an existing variable parameter instead of repeating it', () => {
    expect(
      appendLinkState('https://example.com/runbook?var-env=old&page=1', {
        keepTime: false,
        includeVariables: true,
        variables: { env: { value: 'prod' } },
      }),
    ).toBe('https://example.com/runbook?page=1&var-env=prod');
  });

  it('leaves a URL unchanged when both flags are off', () => {
    expect(
      appendLinkState('https://example.com/runbook', {
        keepTime: false,
        includeVariables: false,
        timeRange: { pastDuration: '1h' },
        variables: { env: { value: 'production' } },
      }),
    ).toBe('https://example.com/runbook');
  });
});

describe('appendLinkState variables', () => {
  it('appends every current variable, including one the destination does not declare', () => {
    expect(
      appendLinkState('/perses/projects/demo/dashboards/service-detail', {
        keepTime: true,
        includeVariables: true,
        timeRange: { pastDuration: '1h' },
        variables: {
          env: { value: 'production' },
          missing: { value: 'nope' },
          empty: { value: '' },
        },
      }),
    ).toBe('/perses/projects/demo/dashboards/service-detail?start=1h&var-env=production&var-missing=nope');
  });

  it('encodes an absolute time range in unix milliseconds', () => {
    expect(
      appendLinkState('/projects/demo/dashboards/service%20detail', {
        keepTime: true,
        includeVariables: false,
        timeRange: { start: new Date('2026-01-01T00:00:00Z'), end: new Date('2026-01-01T01:00:00Z') },
      }),
    ).toBe('/projects/demo/dashboards/service%20detail?start=1767225600000&end=1767229200000');
  });
});

describe('dashboard link validity', () => {
  it('accepts a URL link and a named tag link', () => {
    expect(isTagLink({ url: 'https://perses.dev' })).toBe(false);
    expect(isTagLink({ url: '', tags: [] })).toBe(false);
    expect(isDashboardLinkValid({ url: 'https://perses.dev' })).toBe(true);
    expect(isTagLink({ name: 'Menu', tags: ['traffic'] })).toBe(true);
    expect(isTagLink({ name: 'Both', url: 'https://perses.dev', tags: ['traffic'] })).toBe(true);
    expect(isDashboardLinkValid({ name: 'Menu', tags: [' traffic '] })).toBe(true);
    expect(isDashboardLinkValid({ tags: ['traffic'] })).toBe(false);
    expect(isDashboardLinkValid({ name: 'Both', url: 'https://perses.dev', tags: ['traffic'] })).toBe(false);
  });

  it('keeps time and variable flags on a URL link', () => {
    expect(
      normalizeDashboardLink({
        name: 'Docs',
        url: ' https://perses.dev ',
        keepTime: true,
        includeVariables: true,
        renderVariables: true,
      }),
    ).toEqual({
      name: 'Docs',
      url: 'https://perses.dev',
      renderVariables: true,
      keepTime: true,
      includeVariables: true,
    });
  });

  it('drops the URL when saving a tag link', () => {
    expect(normalizeDashboardLink({ name: ' Menu ', url: '', tags: [' traffic '], keepTime: true })).toEqual({
      name: 'Menu',
      tags: ['traffic'],
      keepTime: true,
    });
  });

  it('rejects more than 20 tags and a tag longer than 50 characters', () => {
    expect(isDashboardLinkValid({ name: 'Menu', tags: Array.from({ length: 21 }, (_, index) => `tag${index}`) })).toBe(
      false,
    );
    expect(isDashboardLinkValid({ name: 'Menu', tags: ['x'.repeat(51)] })).toBe(false);
  });
});
