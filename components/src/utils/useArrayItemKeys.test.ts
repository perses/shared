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

import { act, renderHook } from '@testing-library/react';
import { useArrayItemKeys } from './useArrayItemKeys';

describe('useArrayItemKeys', () => {
  it('preserves remaining item keys on delete and allocates new keys on add or prop growth', () => {
    const { result, rerender } = renderHook(({ len }) => useArrayItemKeys(len), {
      initialProps: { len: 2 },
    });

    const firstKey = result.current.getKey(0);
    const secondKey = result.current.getKey(1);
    expect(firstKey).not.toBe(secondKey);

    act(() => {
      result.current.onDelete(0);
    });
    rerender({ len: 1 });
    expect(result.current.getKey(0)).toBe(secondKey);

    rerender({ len: 3 });
    const thirdKey = result.current.getKey(1);
    const fourthKey = result.current.getKey(2);
    expect(new Set([firstKey, secondKey, thirdKey, fourthKey]).size).toBe(4);
  });
});
