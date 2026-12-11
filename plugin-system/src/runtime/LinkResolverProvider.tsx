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

import type { ReactElement, ReactNode } from 'react';
import React, { createContext, useCallback, useContext } from 'react';

/**
 * An item a host application may be able to turn into a URL.
 *
 * Deliberately not graph-specific: any panel whose data carries items worth linking to can offer
 * them for resolution.
 */
export interface LinkableItem {
  /**
   * What produced the item, so a host can recognise its own data and decline everything else.
   * Omitted when the panel cannot attribute the item to a plugin or datasource.
   */
  source?: {
    /** Kind of the plugin that produced the item, e.g. the query plugin kind or the panel kind. */
    pluginKind?: string;
    /** Name of the datasource the item's data came from, when the panel knows it. */
    datasourceName?: string;
  };
  /**
   * The item's role within its panel, e.g. 'node', 'edge', 'menu-item'. Panel-defined: a host that
   * links different roles to different places uses this to tell them apart.
   */
  role?: string;
  /** The item's human-readable caption, as displayed. Useful for link text or titles. */
  label?: string;
  /**
   * Source-specific payload carried through from the data, e.g. a query string or a resource
   * reference. Never rendered by the panel; it exists so a host can compute a URL from the
   * original data rather than from presentation.
   */
  attributes?: Record<string, unknown>;
}

/**
 * Turns a panel data item into a URL, or `undefined` when the item should not be a link.
 *
 * Item URLs are specific to the application Perses is embedded in — a console's URLs are valid
 * only in that console — so panels cannot compute them and dashboards cannot hard-code them.
 * The embedding application supplies this function instead.
 *
 * Resolution is synchronous and pure, so consumers can render items as real anchors (hover
 * preview, middle-click, open-in-new-tab) rather than click handlers.
 *
 * The returned URL is untrusted: consumers must sanitize it (e.g. `sanitizeUrl` from
 * `@perses-dev/components`) before putting it in the DOM.
 *
 * Host contract: a resolver may depend on host-only state (a time-range constraint, a lazily
 * loaded resource cache) that never travels in {@link LinkableItem}. Memoize the resolver on
 * everything it closes over; a new identity means "links may have changed".
 *
 * Consumer contract: derive links from the resolver during render, or memoize on its identity.
 * Never cache resolved URLs on the data, which would outlive the host state they were built from.
 */
export type LinkResolver = (item: LinkableItem) => string | undefined;

const LinkResolverContext = createContext<LinkResolver | undefined>(undefined);

// Resolvers already reported as broken; limits console logs to one per resolver.
// Keyed by resolver identity and held weakly, so a host that
// swaps its resolver gets a fresh report and a discarded one is not retained.
const reportedResolvers = new WeakSet<LinkResolver>();

export interface LinkResolverProviderProps {
  resolveLink: LinkResolver;
  children?: ReactNode;
}

/**
 * Supplies the link resolver used by panels to turn their data items into URLs.
 *
 * Providers do not chain: when nested, only the innermost resolver is consulted, and if it returns
 * `undefined` the outer resolver is not tried. An inner host that wants fallback must implement it itself.
 *
 * Mounted by the embedding application around the dashboard. Perses itself mounts none: without a
 * provider there is no navigation from data items, which is the correct behavior for a standalone
 * Perses server that has nowhere application-specific to send the user.
 *
 * @example
 * // Recognise your own data and decline everything else.
 * function resolveLink(item: LinkableItem): string | undefined {
 *   if (item.source?.pluginKind !== 'Canvas') return undefined;
 *   const query = item.attributes?.query;
 *   return typeof query === 'string' ? `/search?q=${encodeURIComponent(query)}` : undefined;
 * }
 *
 * <LinkResolverProvider resolveLink={resolveLink}>
 *   <Dashboard />
 * </LinkResolverProvider>
 */
export function LinkResolverProvider({ resolveLink, children }: LinkResolverProviderProps): ReactElement {
  return <LinkResolverContext.Provider value={resolveLink}>{children}</LinkResolverContext.Provider>;
}

/**
 * Returns a resolver for panel data items. Always returns a function: it yields `undefined` when
 * no {@link LinkResolverProvider} is mounted, when the host declines the item, or when the host's
 * resolver throws — a buggy host makes items unlinked, never breaks the dashboard.
 *
 * A throwing resolver is reported once per resolver, not once per item: a panel may resolve
 * hundreds of items per render, and a broken host should not flood the console.
 *
 * A missing provider is normal, not a misconfiguration, so nothing is logged for it.
 *
 * @example
 * const resolveLink = useLinkResolver();
 * // The URL is untrusted: sanitize it before putting it in the DOM.
 * const href = sanitizeUrl(resolveLink({ role: 'node', label: node.label, attributes: node.attributes }));
 * return href ? <a href={href}>{node.label}</a> : <span>{node.label}</span>;
 */
export function useLinkResolver(): LinkResolver {
  const resolveLink = useContext(LinkResolverContext);

  // Memoized on the host's resolver identity so consumers that memoize on this value, or pass it
  // to an effect, do not re-run on every render of their parent.
  return useCallback(
    (item: LinkableItem): string | undefined => {
      if (resolveLink === undefined) {
        return undefined;
      }
      try {
        return resolveLink(item);
      } catch (error) {
        if (!reportedResolvers.has(resolveLink)) {
          reportedResolvers.add(resolveLink);
          console.error('LinkResolver threw while resolving an item; treating items as unlinked.', error);
        }
        return undefined;
      }
    },
    [resolveLink],
  );
}
