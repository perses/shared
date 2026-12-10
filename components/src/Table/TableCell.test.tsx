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

import { render, screen } from '@testing-library/react';

import { TableCell } from './TableCell';

describe('TableCell', () => {
  describe('embedding adjacent cell value into the data_link', () => {
    it('should replace referenced adjacent values', async () => {
      render(
        <TableCell
          density="compact"
          isFirstColumn={false}
          isLastColumn={false}
          adjacentCellsValuesMap={{ code: '200', job: 'prometheus' }}
          dataLink={{ url: 'https://famke.com/${__data.fields["code"]}/${__data.fields["job"]}' }}
        >
          prometheus_http_requests_total
        </TableCell>,
      );
      expect(await screen.findByRole('link', { name: 'prometheus_http_requests_total' })).toBeInTheDocument();
    });
  });

  describe('data link URL sanitization', () => {
    it('does not render a link when the data link uses a javascript: URL', () => {
      render(
        <TableCell
          density="compact"
          isFirstColumn={false}
          isLastColumn={false}
          dataLink={{ url: 'javascript:alert(document.domain)' }}
        >
          prometheus_http_requests_total
        </TableCell>,
      );
      expect(screen.queryByRole('link')).not.toBeInTheDocument();
      expect(screen.getByText('prometheus_http_requests_total')).toBeInTheDocument();
    });

    it('does not render a link when the interpolated data link uses a javascript: URL', () => {
      render(
        <TableCell
          density="compact"
          isFirstColumn={false}
          isLastColumn={false}
          adjacentCellsValuesMap={{ scheme: 'javascript' }}
          dataLink={{ url: '${__data.fields["scheme"]}:alert(document.domain)' }}
        >
          prometheus_http_requests_total
        </TableCell>,
      );
      expect(screen.queryByRole('link')).not.toBeInTheDocument();
    });
  });

  describe('hover expansion', () => {
    // jsdom does not compute layout, so read the hover rule that emotion
    // generated for this cell.
    function getHoverRule(cell: HTMLElement): string {
      const cssText = Array.from(document.querySelectorAll('style'))
        .map((style) => style.textContent ?? '')
        .join('\n');
      const className = Array.from(cell.classList).find((name) => /^css-/.test(name));
      const rule = cssText.match(new RegExp(`\\.${className}:hover #original-cell\\{([^}]*)\\}`));
      return rule?.[1] ?? '';
    }

    it('keeps the hovered content in the normal flow so the row keeps its height', () => {
      render(
        <TableCell density="compact" isFirstColumn={true} isLastColumn={true}>
          a long value that is truncated in the cell
        </TableCell>,
      );
      const hoverRule = getHoverRule(screen.getByRole('cell'));

      // The cell still expands to show the full value...
      expect(hoverRule).toMatch(/(^|;)width:fit-content/);
      expect(hoverRule).toContain('overflow:visible');
      // ...without leaving the flow. An absolutely positioned child collapses a
      // single-column row to its border and lets the next rows move under it.
      expect(hoverRule).not.toContain('position:absolute');
    });
  });
});
