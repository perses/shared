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

import { Box, Divider, IconButton, Link, Portal, Stack, Typography } from '@mui/material';
import type { Exemplar, ExemplarLink, Labels } from '@perses-dev/spec';
import LaunchIcon from 'mdi-material-ui/Launch';
import Pin from 'mdi-material-ui/Pin';
import PinOutline from 'mdi-material-ui/PinOutline';
import type { ReactElement } from 'react';
import { Fragment } from 'react';
import { useResizeObserver } from 'use-resize-observer';

import { usePinnedTooltipZIndex } from '../context/ChartsProvider';
import { useTimeZone } from '../context/TimeZoneProvider';
import type { FormatOptions } from '../model/units';
import { formatValue } from '../model/units';
import {
  assembleTransform,
  getTooltipStyles,
  PIN_TOOLTIP_HELP_TEXT,
  TOOLTIP_BG_COLOR_FALLBACK,
  TOOLTIP_MAX_WIDTH,
  UNPIN_TOOLTIP_HELP_TEXT,
  useMousePosition,
} from '../TimeSeriesTooltip';
import type { CursorCoordinates } from '../TimeSeriesTooltip/tooltip-model';
import { sanitizeUrl } from '../utils/url';

export interface ExemplarMetadataTooltipProps {
  exemplar: Exemplar;
  seriesLabels?: Labels;
  /**
   * CSS selector of the element the tooltip should be portaled into (e.g. `#dashboard`).
   * Passed as-is to `document.querySelector`, so it must be a selector and not a bare element id.
   */
  containerId?: string;
  format?: FormatOptions;
  /**
   * Position where the tooltip has been pinned, or null when it follows the mouse.
   */
  pinnedPos: CursorCoordinates | null;
  enablePinning?: boolean;
  onUnpinClick?: () => void;
}

/**
 * Tooltip showing an exemplar's metadata (links, series labels, exemplar labels, value and timestamp).
 * Follows the mouse while hovering an exemplar marker and can be pinned in place, the same way
 * the annotation tooltip works. The links of the exemplar (e.g. to its trace in a tracing UI) open
 * in a new tab; they can only be reached once the tooltip is pinned. Pinning is driven by `pinnedPos`:
 * a consumer that renders links must set it when an exemplar is clicked, whether or not `enablePinning`
 * is set, as `enablePinning` only controls the pin hint of an unpinned tooltip. A pinned tooltip always
 * shows its unpin button, which calls `onUnpinClick`.
 */
export function ExemplarMetadataTooltip({
  exemplar,
  seriesLabels,
  containerId,
  format,
  pinnedPos,
  enablePinning = true,
  onUnpinClick,
}: ExemplarMetadataTooltipProps): ReactElement | null {
  const { formatWithUserTimeZone } = useTimeZone();
  const mousePos = useMousePosition();
  const { height, width, ref: tooltipRef } = useResizeObserver<HTMLDivElement>();
  const pinnedTooltipZIndex = usePinnedTooltipZIndex();

  const isPinned = pinnedPos !== null;
  if (!isPinned && mousePos === null) return null;

  const containerElement = containerId ? document.querySelector(containerId) : undefined;
  const maxHeight = containerElement ? containerElement.getBoundingClientRect().height : undefined;
  // Fall back to the pinned position: a pinned tooltip can render before any mousemove happened.
  const transform = assembleTransform(mousePos ?? pinnedPos, pinnedPos, height ?? 0, width ?? 0, containerElement);

  const { labels, value, timestamp } = exemplar;
  const formattedValue = formatValue(value, format);
  const date = new Date(timestamp);
  const formattedDate = formatWithUserTimeZone(date, 'MMM dd, yyyy - ');
  const formattedTime = formatWithUserTimeZone(date, 'HH:mm:ss');

  // Only sections with content take part in the layout, so no divider is left dangling
  // when a label set is empty.
  const sections: Array<{ key: string; content: ReactElement }> = [];
  // Links come first: they are the main action of the tooltip and must not be pushed out of
  // view by long label sets. The URLs are built from exemplar labels, i.e. from data that is
  // not controlled by Perses, so an unsafe one (e.g. javascript:) is never rendered as a link.
  // An empty URL (e.g. built from a missing label) would open the current page, so it is not rendered either.
  // Links come from plugins and can repeat; an exact duplicate (same name and URL) is shown once.
  const seenLinks = new Set<string>();
  const safeLinks = (exemplar.links ?? []).filter((link) => {
    if (typeof link?.url !== 'string' || link.url.trim() === '' || sanitizeUrl(link.url) === undefined) {
      return false;
    }
    const key = linkKey(link);
    if (seenLinks.has(key)) {
      return false;
    }
    seenLinks.add(key);
    return true;
  });
  if (safeLinks.length > 0) {
    sections.push({ key: 'links', content: <LinkList links={safeLinks} /> });
  }
  if (seriesLabels && Object.keys(seriesLabels).length > 0) {
    sections.push({ key: 'series-labels', content: <LabelGrid title="Series labels" labels={seriesLabels} /> });
  }
  if (Object.keys(labels).length > 0) {
    sections.push({ key: 'exemplar-labels', content: <LabelGrid title="Exemplar labels" labels={labels} /> });
  }
  sections.push({
    key: 'value',
    content: (
      <Box>
        <Typography variant="overline" component="div">
          Value
        </Typography>
        <Typography fontWeight={700}>{formattedValue}</Typography>
      </Box>
    ),
  });

  return (
    <Portal container={containerElement}>
      <Box
        ref={tooltipRef}
        sx={(theme) => getTooltipStyles(theme, pinnedPos, maxHeight, pinnedTooltipZIndex)}
        style={{ transform }}
      >
        <Stack spacing={0.5}>
          <Box
            sx={(theme) => ({
              width: '100%',
              maxWidth: TOOLTIP_MAX_WIDTH,
              padding: theme.spacing(1.5, 2, 0.5, 2),
              backgroundColor: theme.palette.designSystem?.grey[800] ?? TOOLTIP_BG_COLOR_FALLBACK,
              position: 'sticky',
              top: 0,
              left: 0,
            })}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', paddingBottom: 0.5, width: '100%' }}>
              <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                <Typography
                  variant="caption"
                  sx={(theme) => ({
                    color: theme.palette.common.white,
                  })}
                >
                  {formattedDate}
                </Typography>
                <Typography variant="caption">
                  <strong>{formattedTime}</strong>
                </Typography>
              </Box>
              {/* A pinned tooltip always gets its unpin button, even without `enablePinning`: it can be
                  pinned to reach its links, and the chart it was pinned on may have scrolled out of view. */}
              {(enablePinning || isPinned) && (
                <Stack direction="row" alignItems="center" sx={{ marginLeft: 1, flexShrink: 0 }}>
                  <Typography sx={{ marginRight: 0.5, fontSize: 11, verticalAlign: 'middle' }}>
                    {isPinned ? UNPIN_TOOLTIP_HELP_TEXT : PIN_TOOLTIP_HELP_TEXT}
                  </Typography>
                  {isPinned ? (
                    <IconButton
                      aria-label={UNPIN_TOOLTIP_HELP_TEXT}
                      onClick={() => {
                        if (onUnpinClick !== undefined) onUnpinClick();
                      }}
                      sx={{ padding: 0, color: 'inherit' }}
                    >
                      <Pin sx={{ fontSize: 16 }} />
                    </IconButton>
                  ) : (
                    <PinOutline sx={{ fontSize: 16 }} />
                  )}
                </Stack>
              )}
            </Box>
            <Divider sx={(theme) => ({ width: '100%', borderColor: theme.palette.grey['500'] })} />
          </Box>
          <Stack spacing={1} sx={(theme) => ({ padding: theme.spacing(0.5, 2, 1.5, 2) })}>
            {sections.map((section, index) => (
              <Fragment key={section.key}>
                {index > 0 && <Divider sx={(theme) => ({ borderColor: theme.palette.grey['500'] })} />}
                {section.content}
              </Fragment>
            ))}
          </Stack>
        </Stack>
      </Box>
    </Portal>
  );
}

function linkKey(link: ExemplarLink): string {
  return `${link.name ?? ''}|${link.url}`;
}

function LinkList({ links }: { links: ExemplarLink[] }): ReactElement {
  return (
    <Box>
      <Typography variant="overline" component="div">
        Links
      </Typography>
      <Stack component="ul" spacing={0.25} sx={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {links.map((link) => (
          <Box component="li" key={linkKey(link)}>
            <Link
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              variant="body1"
              color="inherit"
              fontWeight={700}
              sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, wordBreak: 'break-all' }}
            >
              {link.name?.trim() || link.url}
              <LaunchIcon aria-hidden sx={{ fontSize: 14, flexShrink: 0 }} />
            </Link>
          </Box>
        ))}
      </Stack>
    </Box>
  );
}

function LabelGrid({ title, labels }: { title: string; labels: Labels }): ReactElement {
  const entries = Object.entries(labels);
  return (
    <Box>
      <Typography variant="overline" component="div">
        {title}
      </Typography>
      <Box
        sx={{
          display: 'grid',
          // The first column is sized by the longest label name, so all values line up
          // at the same horizontal position.
          gridTemplateColumns: 'minmax(0, max-content) minmax(0, 1fr)',
          columnGap: 0.5,
          rowGap: 0.25,
        }}
      >
        {entries.map(([labelName, labelValue]) => (
          <Fragment key={labelName}>
            <Typography sx={{ wordBreak: 'break-all' }}>{labelName}:</Typography>
            <Typography fontWeight={700} sx={{ wordBreak: 'break-all' }}>
              {labelValue}
            </Typography>
          </Fragment>
        ))}
      </Box>
    </Box>
  );
}
