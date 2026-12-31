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

import { getOverrideColor } from './color-overrides';

describe('getOverrideColor', () => {
  it('returns the color of the first matching override', () => {
    expect(
      getOverrideColor('errors_total', [
        { regex: 'errors', color: '#ff0000' },
        { regex: 'total', color: '#00ff00' },
      ]),
    ).toBe('#ff0000');
  });

  it('returns undefined when no override matches', () => {
    expect(getOverrideColor('latency', [{ regex: 'errors', color: '#ff0000' }])).toBeUndefined();
  });

  it('returns undefined when overrides are absent or empty', () => {
    expect(getOverrideColor('errors')).toBeUndefined();
    expect(getOverrideColor('errors', [])).toBeUndefined();
  });

  it('ignores invalid and empty regex patterns and continues to the next override', () => {
    expect(
      getOverrideColor('errors_total', [
        { regex: '[', color: '#ff0000' },
        { regex: '', color: '#0000ff' },
        { regex: 'errors', color: '#00ff00' },
      ]),
    ).toBe('#00ff00');
  });

  it('returns undefined when all patterns are empty or invalid', () => {
    expect(
      getOverrideColor('latency', [
        { regex: '', color: '#ff0000' },
        { regex: '[', color: '#00ff00' },
      ]),
    ).toBeUndefined();
  });

  it('supports JavaScript regex syntax without treating patterns as exact strings', () => {
    const overrides = [{ regex: '^errors_\\d+$', color: '#ff0000' }];
    expect(getOverrideColor('errors_42', overrides)).toBe('#ff0000');
    expect(getOverrideColor('errors_total', overrides)).toBeUndefined();
    expect(getOverrideColor('other_errors_42', overrides)).toBeUndefined();
  });
});
