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

import type { AbsoluteTimeRange } from '@perses-dev/spec';
import type { Query, QueryCache, QueryKey } from '@tanstack/react-query';
import { hashKey } from '@tanstack/react-query';

/**
 * Whether a part of a query key is an absolute time range.
 */
export function isAbsoluteTimeRangeKeyPart(part: unknown): part is AbsoluteTimeRange {
  return (
    typeof part === 'object' &&
    part !== null &&
    'start' in part &&
    'end' in part &&
    part.start instanceof Date &&
    part.end instanceof Date
  );
}

/**
 * Whether a query key holds an absolute time range, so that a new range gives the query a new key.
 */
export function isKeyedByTimeRange(queryKey: QueryKey): boolean {
  return queryKey.some(isAbsoluteTimeRangeKeyPart);
}

/**
 * Returns the data that the same query last returned for another time range, for use as `placeholderData`.
 *
 * Queries that hold the absolute time range in their key get a new key whenever the range changes, which includes
 * every refresh of a relative range. `useQueries` gives a new key a new observer, which has no previous data, so
 * `keepPreviousData` cannot help: without this, every panel would drop its content and show its loading state until
 * the new data arrives.
 *
 * @param queryCache The cache to look in.
 * @param queryKey The key of the query that has no data yet.
 * @param timeRangeIndexes The positions in the key that change with the time range: the range itself and any value
 * derived from it, such as a step. Every other part must be equal for a cached query to count as the same query.
 */
export function getDataAtOtherTimeRange<TData>(
  queryCache: QueryCache,
  queryKey: QueryKey,
  timeRangeIndexes: readonly number[],
): TData | undefined {
  const hashWithoutTimeRange = (key: QueryKey): string =>
    hashKey(key.filter((_, index) => !timeRangeIndexes.includes(index)));
  const target = hashWithoutTimeRange(queryKey);
  // Narrow the search to the parts of the key before the time range; the hash comparison below decides.
  const prefix = queryKey.slice(0, Math.min(...timeRangeIndexes));

  let latest: Query | undefined;
  for (const query of queryCache.findAll({ queryKey: prefix })) {
    if (query.state.data === undefined || query.queryKey.length !== queryKey.length) continue;
    if (hashWithoutTimeRange(query.queryKey) !== target) continue;
    if (latest === undefined || query.state.dataUpdatedAt > latest.state.dataUpdatedAt) {
      latest = query;
    }
  }
  return latest?.state.data as TData | undefined;
}
