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

import { getEmotionRuleText } from '../test/emotion-styles';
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

  describe('expandOnHover', () => {
    const props = { density: 'compact', isFirstColumn: false, isLastColumn: false } as const;

    it('expands ordinary cells on hover by default and keeps them in the normal flow', () => {
      render(<TableCell {...props}>value</TableCell>);
      const hoverRule = getEmotionRuleText(screen.getByRole('cell'), ':hover #original-cell');
      // Absolute positioning would take the content out of the flow and collapse a single-column row.
      expect(hoverRule).not.toContain('position: absolute');
      expect(hoverRule).toContain('width: fit-content');
      expect(hoverRule).toContain('white-space: nowrap');
      expect(hoverRule).toContain('overflow: visible');
    });

    it('does not expand cells when expandOnHover is false but keeps the hover highlight', () => {
      render(
        <TableCell {...props} expandOnHover={false}>
          value
        </TableCell>,
      );
      const hoverRule = getEmotionRuleText(screen.getByRole('cell'), ':hover #original-cell');
      expect(hoverRule).not.toContain('position: absolute');
      expect(hoverRule).not.toContain('fit-content');
      expect(hoverRule).toContain('outline');
    });
  });
});
