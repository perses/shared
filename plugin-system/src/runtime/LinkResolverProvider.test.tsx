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

import { render, screen } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';

import type { LinkableItem, LinkResolver } from './LinkResolverProvider';
import { LinkResolverProvider, useLinkResolver } from './LinkResolverProvider';

const item: LinkableItem = {
  role: 'node',
  label: 'Node one',
  source: { pluginKind: 'Canvas', datasourceName: 'my-source' },
  attributes: { query: 'q' },
};

const resolvers: LinkResolver[] = [];

const stableResolveLink: LinkResolver = () => 'https://example.com';

function ManyItems(): ReactElement {
  const resolveLink = useLinkResolver();
  const hrefs = ['a', 'b', 'c'].map((label) => resolveLink({ label }) ?? '');
  return <span data-testid="href">{hrefs.join('')}</span>;
}

function Probe(): ReactElement {
  const resolveLink = useLinkResolver();
  resolvers.push(resolveLink);
  return <span data-testid="href">{resolveLink(item) ?? ''}</span>;
}

function renderProbe(resolveLink?: LinkResolver, children?: ReactNode): void {
  const probe = children ?? <Probe />;
  render(resolveLink ? <LinkResolverProvider resolveLink={resolveLink}>{probe}</LinkResolverProvider> : probe);
}

function href(): string {
  return screen.getByTestId('href').textContent ?? '';
}

describe('useLinkResolver', () => {
  beforeEach(() => {
    resolvers.length = 0;
  });

  it('returns the URL from the provider', () => {
    renderProbe((linkable) => `https://example.com/${linkable.label}`);
    expect(href()).toBe('https://example.com/Node one');
  });

  it('yields undefined when no provider is mounted', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    renderProbe();
    expect(href()).toBe('');
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    warn.mockRestore();
    error.mockRestore();
  });

  it('yields undefined when the resolver declines', () => {
    renderProbe(() => undefined);
    expect(href()).toBe('');
  });

  it('uses the innermost provider when nested', () => {
    render(
      <LinkResolverProvider resolveLink={() => 'https://outer.example.com'}>
        <LinkResolverProvider resolveLink={() => 'https://inner.example.com'}>
          <Probe />
        </LinkResolverProvider>
      </LinkResolverProvider>,
    );
    expect(href()).toBe('https://inner.example.com');
  });

  it('keeps the same resolver identity across re-renders with the same resolveLink', () => {
    const { rerender } = render(
      <LinkResolverProvider resolveLink={stableResolveLink}>
        <Probe />
      </LinkResolverProvider>,
    );
    rerender(
      <LinkResolverProvider resolveLink={stableResolveLink}>
        <Probe />
      </LinkResolverProvider>,
    );
    expect(resolvers).toHaveLength(2);
    expect(resolvers[0]).toBe(resolvers[1]);
  });

  it('gives consumers the new result when the provider re-renders with a different resolveLink', () => {
    const { rerender } = render(
      <LinkResolverProvider resolveLink={() => 'https://example.com/old'}>
        <Probe />
      </LinkResolverProvider>,
    );
    expect(href()).toBe('https://example.com/old');
    rerender(
      <LinkResolverProvider resolveLink={() => 'https://example.com/new'}>
        <Probe />
      </LinkResolverProvider>,
    );
    expect(href()).toBe('https://example.com/new');
    expect(resolvers[resolvers.length - 1]).not.toBe(resolvers[0]);
  });

  it('yields undefined and logs once when the resolver throws', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    renderProbe(() => {
      throw new Error('resolver exploded');
    });
    expect(href()).toBe('');
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });

  it('logs once however many items the resolver throws on', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <LinkResolverProvider
        resolveLink={() => {
          throw new Error('resolver exploded');
        }}
      >
        <ManyItems />
      </LinkResolverProvider>,
    );
    expect(href()).toBe('');
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });

  it('passes source, role, label and attributes through unchanged', () => {
    const resolveLink = vi.fn<LinkResolver>().mockReturnValue(undefined);
    renderProbe(resolveLink);
    expect(resolveLink).toHaveBeenCalledWith(item);
  });
});
