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

import { describe, expect, it } from 'vitest';

import { getTagConstraintMessage } from './dashboard-link';

describe('getTagConstraintMessage', () => {
  it('accepts an empty list and a usable tag', () => {
    expect(getTagConstraintMessage([])).toBeUndefined();
    expect(getTagConstraintMessage(['traffic'])).toBeUndefined();
    expect(getTagConstraintMessage(['  ops '])).toBeUndefined();
  });

  it('rejects an empty tag', () => {
    expect(getTagConstraintMessage([' '])).toBe('link tag must not be empty');
    expect(getTagConstraintMessage(['\u0085'])).toBe('link tag must not be empty');
  });

  it('rejects a tag longer than 50 code points', () => {
    expect(getTagConstraintMessage(['a'.repeat(51)])).toContain('cannot contain more than 50 characters');
    expect(getTagConstraintMessage(['é'.repeat(51)])).toContain('cannot contain more than 50 characters');
  });

  it('rejects more than 20 tags', () => {
    expect(getTagConstraintMessage(Array.from({ length: 21 }, (_, index) => String(index + 1)))).toBe(
      'cannot contain more than 20 tags',
    );
  });
});
