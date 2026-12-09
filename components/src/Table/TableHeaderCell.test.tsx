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

import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { getEmotionRuleText } from '../test/emotion-styles';
import { TableHeaderCell } from './TableHeaderCell';

describe('TableHeaderCell', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('opts out of expanding on hover', () => {
    render(
      <TableHeaderCell density="standard" isFirstColumn={false} isLastColumn={false} variant="head">
        Header
      </TableHeaderCell>,
    );

    const hoverRule = getEmotionRuleText(
      screen.getByText('Header').closest('td') as HTMLElement,
      ':hover #original-cell',
    );
    expect(hoverRule).not.toContain('position: absolute');
    expect(hoverRule).not.toContain('fit-content');
    expect(hoverRule).toContain('outline');
  });

  it.each([
    { children: 'Header', tooltip: 'Header' },
    { children: 42, tooltip: '42' },
  ])('shows a tooltip for primitive children', async ({ children, tooltip }) => {
    vi.useFakeTimers();

    render(
      <TableHeaderCell density="standard" isFirstColumn={false} isLastColumn={false} variant="head">
        {children}
      </TableHeaderCell>,
    );

    await act(async () => {
      await userEvent.hover(screen.getByText(String(children)));
      await vi.advanceTimersByTimeAsync(500);
    });

    expect(screen.getByRole('tooltip')).toHaveTextContent(tooltip);
  });

  it('does not show a tooltip for non-primitive children', async () => {
    vi.useFakeTimers();

    render(
      <TableHeaderCell density="standard" isFirstColumn={false} isLastColumn={false} variant="head">
        <span>Header</span>
      </TableHeaderCell>,
    );

    await act(async () => {
      await userEvent.hover(screen.getByText('Header'));
      await vi.advanceTimersByTimeAsync(500);
    });

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });
});
