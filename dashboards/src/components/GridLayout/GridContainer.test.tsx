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

import { render } from '@testing-library/react';

import { GridContainer } from './GridContainer';

function containerRules(isEditMode?: boolean): string {
  const { container } = render(<GridContainer isEditMode={isEditMode}>panel</GridContainer>);
  const className = container
    .querySelector('section')
    ?.className.split(' ')
    .find((name) => name.startsWith('css-'));
  const css = Array.from(document.querySelectorAll('style'))
    .map((style) => style.textContent ?? '')
    .join('');
  return css
    .split('}')
    .filter((rule) => className && rule.includes(`.${className}`) && rule.includes('.snapgrid-item'))
    .join('}');
}

describe('GridContainer', () => {
  it('lets panels use touch scrolling outside edit mode', () => {
    expect(containerRules(false)).toMatch(/touch-action:\s*auto\s*!important/);
  });

  it('leaves the touch handling of the grid in edit mode', () => {
    expect(containerRules(true)).not.toContain('touch-action');
  });
});
