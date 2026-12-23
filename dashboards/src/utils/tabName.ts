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

import type { DashboardTabDefinition } from '../model';

const MAX_NAME_LENGTH = 75;
const FALLBACK_NAME = 'tab';

/** Truncates without leaving a trailing `.`. */
const truncate = (name: string, maxLength: number): string => name.slice(0, maxLength).replace(/[.]+$/, '');

/**
 * Derives a valid, unused Perses name from a tab label: accents removed, lower-cased, invalid character runs replaced
 * by `_`, trimmed, max 75 characters, `_2`, `_3`... suffix on collision, `tab` when empty.
 * The Grafana migration (Go) implements the same rules.
 */
export function getTabNameFromLabel(label: string, usedNames: readonly string[] = []): string {
  const base =
    label
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9_.-]+/g, '_')
      .replace(/\.{2,}/g, '.')
      .replace(/^[_.-]+|[_.-]+$/g, '') || FALLBACK_NAME;

  const used = new Set(usedNames);
  let name = truncate(base, MAX_NAME_LENGTH);
  for (let suffix = 2; used.has(name); suffix++) {
    const suffixText = `_${suffix}`;
    name = `${truncate(base, MAX_NAME_LENGTH - suffixText.length)}${suffixText}`;
  }
  return name;
}

export function getTabLabel(tab: Pick<DashboardTabDefinition, 'name' | 'display'>): string {
  return tab.display?.name || tab.name;
}
