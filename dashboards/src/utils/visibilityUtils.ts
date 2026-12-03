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

import type { VariableStateMap } from '@perses-dev/plugin-system';
import type { Visibility } from '@perses-dev/spec';

// Anchored like a Prometheus matcher. A leading RE2 (?i) becomes the JS i flag.
// A pattern the JS engine rejects hides the group.
function compilePattern(pattern: string): RegExp | undefined {
  const caseInsensitive = pattern.startsWith('(?i)');
  const source = caseInsensitive ? pattern.slice(4) : pattern;
  try {
    return new RegExp(`^(?:${source})$`, caseInsensitive ? 'i' : '');
  } catch {
    return undefined;
  }
}

/**
 * A group without visibility is always visible. Otherwise the selected values of the variable are tested against
 * `visibility.value` with `visibility.operator` (default `equals`). An unknown variable, an empty selection, an
 * invalid pattern, or a variable still loading with no value yet, hides the group. A refresh that keeps the previous
 * value leaves the group mounted.
 */
export function isPanelGroupVisible(visibility: Visibility | undefined, variableValues: VariableStateMap): boolean {
  if (!visibility) {
    return true;
  }
  const state = variableValues[visibility.variable];
  if (!state || (state.loading && state.value === null)) {
    return false;
  }
  const selected = [state.value ?? []].flat();
  if (selected.length === 0) {
    return false;
  }
  const operator = visibility.operator ?? 'equals';
  if (operator === 'matches' || operator === 'notMatches') {
    const patterns: RegExp[] = [];
    for (const pattern of visibility.value) {
      const expression = compilePattern(pattern);
      if (!expression) {
        return false;
      }
      patterns.push(expression);
    }
    const matched = selected.some((value) => patterns.some((pattern) => pattern.test(value)));
    return operator === 'notMatches' ? !matched : matched;
  }
  const listed = selected.some((value) => visibility.value.includes(value));
  return operator === 'notEquals' ? !listed : listed;
}

export interface VisibilityNotice {
  hidden: boolean;
  description: string;
}

const operatorText: Readonly<Record<NonNullable<Visibility['operator']>, string>> = {
  equals: 'is any of',
  notEquals: 'is none of',
  matches: 'matches any of',
  notMatches: 'matches none of',
};

export function visibilityNotice(visibility: Visibility, variableValues: VariableStateMap): VisibilityNotice {
  const operator = visibility.operator ?? 'equals';
  return {
    hidden: !isPanelGroupVisible(visibility, variableValues),
    description: `Shown when ${visibility.variable} ${operatorText[operator]} ${visibility.value.join(', ')}`,
  };
}
