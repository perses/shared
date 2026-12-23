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

import type { ColorOverride } from '../model/color-overrides';

/**
 * Returns the color of the first override whose regex matches the given name.
 * Empty and invalid patterns are skipped. Returns undefined if no override matches,
 * allowing the caller to choose its own fallback color.
 */
export function getOverrideColor(name: string, overrides?: readonly ColorOverride[]): string | undefined {
  for (const override of overrides ?? []) {
    if (override.regex === '') {
      continue;
    }
    let regex: RegExp;
    try {
      regex = new RegExp(override.regex);
    } catch (error) {
      if (!(error instanceof SyntaxError)) {
        throw error;
      }
      // Incomplete patterns must not prevent charts from rendering while editing.
      continue;
    }
    if (regex.test(name)) {
      return override.color;
    }
  }
  return undefined;
}
