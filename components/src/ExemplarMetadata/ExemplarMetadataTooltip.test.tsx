// Copyright The Perses Authors
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import type { Exemplar, Labels } from '@perses-dev/spec';
import { fireEvent, render, screen } from '@testing-library/react';

import { ChartsProvider } from '../context/ChartsProvider';
import { testChartsTheme } from '../test-utils';
import type { CursorCoordinates } from '../TimeSeriesTooltip/tooltip-model';
import { ExemplarMetadataTooltip } from './ExemplarMetadataTooltip';

const seriesLabels: Labels = {
  __name__: 'http_requests_total',
  job: 'demo',
};

const exemplar: Exemplar = {
  labels: { trace_id: 'abc-123', span_id: 'def-456' },
  value: 42,
  timestamp: 1700000000000,
};

const pinnedPos: CursorCoordinates = {
  page: { x: 10, y: 10 },
  client: { x: 10, y: 10 },
  plotCanvas: { x: 10, y: 10 },
  target: null,
};

function getTooltipElement(): Element | null {
  return screen.getByText('Exemplar labels').closest('[style*="transform"]');
}

describe('ExemplarMetadataTooltip', () => {
  const onUnpinClick = vi.fn();

  const renderComponent = (props?: Partial<React.ComponentProps<typeof ExemplarMetadataTooltip>>): void => {
    render(
      <ExemplarMetadataTooltip
        exemplar={exemplar}
        seriesLabels={seriesLabels}
        pinnedPos={pinnedPos}
        onUnpinClick={onUnpinClick}
        {...props}
      />,
    );
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders exemplar labels, series labels, value and date-time header when pinned', () => {
    renderComponent();
    expect(screen.getByText('Nov 14, 2023 -')).toBeVisible();
    expect(screen.getByText('22:13:20')).toBeVisible();
    expect(screen.getByText('Exemplar labels')).toBeVisible();
    expect(screen.getByText('trace_id:')).toBeVisible();
    expect(screen.getByText('abc-123')).toBeVisible();
    expect(screen.getByText('Series labels')).toBeVisible();
    expect(screen.getByText('http_requests_total')).toBeVisible();
    expect(screen.getByText('42')).toBeVisible();
  });

  it('renders while following the mouse when not pinned', () => {
    renderComponent({ pinnedPos: null });
    expect(screen.queryByText('Exemplar labels')).not.toBeInTheDocument();
    fireEvent.mouseMove(window, { pageX: 10, pageY: 10, clientX: 10, clientY: 10 });
    expect(screen.getByText('Exemplar labels')).toBeVisible();
  });

  it('shows the unpin affordance and calls onUnpinClick when the pin icon is clicked', () => {
    renderComponent();
    expect(screen.getByText('Click chart to unpin')).toBeVisible();
    fireEvent.click(screen.getByTestId('PinIcon'));
    expect(onUnpinClick).toHaveBeenCalledTimes(1);
  });

  it('shows the unpin button of a pinned tooltip without enablePinning', () => {
    renderComponent({ enablePinning: false });
    fireEvent.click(screen.getByRole('button', { name: 'Click chart to unpin' }));
    expect(onUnpinClick).toHaveBeenCalledTimes(1);
  });

  it('shows no pin affordance on an unpinned tooltip without enablePinning', () => {
    renderComponent({ enablePinning: false, pinnedPos: null });
    fireEvent.mouseMove(window, { pageX: 10, pageY: 10, clientX: 10, clientY: 10 });
    expect(screen.getByText('Exemplar labels')).toBeVisible();
    expect(screen.queryByTestId('PinOutlineIcon')).not.toBeInTheDocument();
  });

  it('does not render a series labels section when seriesLabels is undefined', () => {
    renderComponent({ seriesLabels: undefined });
    expect(screen.queryByText('Series labels')).not.toBeInTheDocument();
    expect(screen.getByText('Exemplar labels')).toBeVisible();
  });

  it('does not render a links section when the exemplar has no links', () => {
    renderComponent();
    expect(screen.queryByText('Links')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('renders the exemplar links, opening in a new tab', () => {
    renderComponent({
      exemplar: {
        ...exemplar,
        links: [
          { name: 'View trace', url: 'http://localhost:16686/trace/abc-123' },
          { url: '/explore?explorer=Tempo-TempoExplorer' },
        ],
      },
    });
    expect(screen.getByText('Links')).toBeVisible();

    const named = screen.getByRole('link', { name: 'View trace' });
    expect(named).toHaveAttribute('href', 'http://localhost:16686/trace/abc-123');
    expect(named).toHaveAttribute('target', '_blank');
    expect(named).toHaveAttribute('rel', 'noopener noreferrer');

    // Without a name, the URL itself is the link text.
    const unnamed = screen.getByRole('link', { name: '/explore?explorer=Tempo-TempoExplorer' });
    expect(unnamed).toHaveAttribute('href', '/explore?explorer=Tempo-TempoExplorer');
  });

  it('uses the URL as the link text when the name is empty or blank', () => {
    renderComponent({
      exemplar: {
        ...exemplar,
        links: [
          { name: '', url: 'http://localhost:16686/trace/empty' },
          { name: '   ', url: 'http://localhost:16686/trace/blank' },
        ],
      },
    });
    expect(screen.getByRole('link', { name: 'http://localhost:16686/trace/empty' })).toHaveAttribute(
      'href',
      'http://localhost:16686/trace/empty',
    );
    expect(screen.getByRole('link', { name: 'http://localhost:16686/trace/blank' })).toHaveAttribute(
      'href',
      'http://localhost:16686/trace/blank',
    );
  });

  it('renders an exact duplicate link only once', () => {
    const link = { name: 'View trace', url: 'http://localhost:16686/trace/abc-123' };
    renderComponent({
      exemplar: {
        ...exemplar,
        links: [link, { ...link }, { name: 'Other trace view', url: link.url }],
      },
    });

    expect(screen.getAllByRole('link', { name: 'View trace' })).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Other trace view' })).toHaveAttribute('href', link.url);
  });

  it('does not render links with an unsafe URL', () => {
    renderComponent({
      exemplar: {
        ...exemplar,
        links: [{ name: 'Unsafe', url: 'javascript:alert(1)' }],
      },
    });
    expect(screen.queryByText('Links')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByText('Unsafe')).not.toBeInTheDocument();
  });

  it('does not render links with an empty URL', () => {
    renderComponent({
      exemplar: {
        ...exemplar,
        links: [
          { name: 'Empty', url: '' },
          { name: 'Blank', url: '   ' },
        ],
      },
    });
    expect(screen.queryByText('Links')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('does not render a divider for empty label sets', () => {
    render(<ExemplarMetadataTooltip exemplar={{ ...exemplar, labels: {} }} seriesLabels={{}} pinnedPos={pinnedPos} />);
    expect(screen.queryByText('Series labels')).not.toBeInTheDocument();
    expect(screen.queryByText('Exemplar labels')).not.toBeInTheDocument();
    expect(screen.getByText('Value')).toBeVisible();
    // Only the header divider remains: no separator is left for the hidden label sections.
    expect(document.body.querySelectorAll('hr')).toHaveLength(1);
  });

  describe('stacking of a pinned tooltip', () => {
    it('stays below the dashboard chrome by default', () => {
      renderComponent();
      expect(getTooltipElement()).toHaveStyle({ zIndex: '3' });
    });

    it('uses the pinnedTooltipZIndex of the ChartsProvider, e.g. inside the panel editor drawer', () => {
      render(
        <ChartsProvider chartsTheme={testChartsTheme} pinnedTooltipZIndex={1201}>
          <ExemplarMetadataTooltip exemplar={exemplar} seriesLabels={seriesLabels} pinnedPos={pinnedPos} />
        </ChartsProvider>,
      );
      expect(getTooltipElement()).toHaveStyle({ zIndex: '1201' });
    });
  });
});
