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

import type { TimeSeries } from '@perses-dev/spec';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ECharts as EChartsInstance } from 'echarts/core';
import type { MutableRefObject, ReactElement } from 'react';

import { ChartsProvider } from '../context/ChartsProvider';
import type { TimeChartSeriesMapping } from '../model';
import { testChartsTheme } from '../test-utils';
import { getNearbySeriesData } from './nearby-series';
import { TimeChartTooltip } from './TimeChartTooltip';
import type { CursorCoordinates } from './tooltip-model';

// The nearby series are read from the ECharts instance, which is not rendered in these tests.
vi.mock('./nearby-series', () => ({ getNearbySeriesData: vi.fn() }));

const pinnedPos: CursorCoordinates = {
  page: { x: 100, y: 100 },
  client: { x: 100, y: 100 },
  plotCanvas: { x: 50, y: 50 },
  target: null,
};

const chartRef: MutableRefObject<EChartsInstance | undefined> = { current: undefined };
const data: TimeSeries[] = [];
const seriesMapping: TimeChartSeriesMapping = [];

function renderTooltip(wrapper?: (children: ReactElement) => ReactElement): void {
  const tooltip = (
    <TimeChartTooltip chartRef={chartRef} data={data} seriesMapping={seriesMapping} pinnedPos={pinnedPos} />
  );
  render(wrapper ? wrapper(tooltip) : tooltip);
  // The tooltip renders once the mouse position is known.
  fireEvent.mouseMove(window, { pageX: 10, pageY: 10, clientX: 10, clientY: 10 });
}

function getTooltipElement(): Element | null {
  return screen.getByText('series-a').closest('[style*="transform"]');
}

describe('TimeChartTooltip', () => {
  beforeEach(() => {
    vi.mocked(getNearbySeriesData).mockReturnValue([
      {
        seriesIdx: 0,
        datumIdx: 0,
        seriesName: 'series-a',
        date: 1700000000000,
        markerColor: '#ff0000',
        x: 1700000000000,
        y: 1,
        formattedY: '1',
        isClosestToCursor: true,
      },
    ]);
  });

  describe('stacking of a pinned tooltip', () => {
    it('stays below the dashboard chrome by default', () => {
      renderTooltip();
      expect(getTooltipElement()).toHaveStyle({ zIndex: '3' });
    });

    it('uses the pinnedTooltipZIndex of the ChartsProvider', () => {
      renderTooltip((children) => (
        <ChartsProvider chartsTheme={testChartsTheme} pinnedTooltipZIndex={1201}>
          {children}
        </ChartsProvider>
      ));
      expect(getTooltipElement()).toHaveStyle({ zIndex: '1201' });
    });
  });
});
