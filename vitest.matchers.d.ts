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

import type { TestingLibraryMatchers } from '@testing-library/jest-dom/matchers';

type AsymmetricStringMatcher = { asymmetricMatch(value: string): boolean };

// jest-dom v5's index signature would allow unknown or misspelled matcher names.
type NamedMatchers<T> = {
  [K in keyof T as string extends K ? never : K]: T[K];
};

declare module 'vitest' {
  // jest-dom v5 declares assertion methods, not the raw matcher functions passed to expect.extend.
  interface Assertion<R extends void | Promise<void> = void> extends NamedMatchers<
    TestingLibraryMatchers<AsymmetricStringMatcher, R>
  > {}
}
