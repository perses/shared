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
  it('updates item keys after onDelete is called', () => {
    const { result } = renderHook(() => useArrayItemKeys());

    const initialKey0 = result.current.getKey(0);
    const initialKey1 = result.current.getKey(1);
    expect(initialKey0).not.toBe(initialKey1);

    act(() => {
      result.current.onDelete();
    });

    expect(result.current.getKey(0)).not.toBe(initialKey0);
    expect(result.current.getKey(0)).not.toBe(initialKey1);
  });
});
