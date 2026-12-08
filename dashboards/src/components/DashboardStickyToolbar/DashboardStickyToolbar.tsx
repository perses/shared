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

import type { SxProps, Theme } from '@mui/material';
import { AppBar, Box, IconButton, useMediaQuery, useScrollTrigger, useTheme } from '@mui/material';
import { useTimeZone } from '@perses-dev/components';
import type { TimeZoneOption } from '@perses-dev/components';
import { useTimeZoneParams } from '@perses-dev/plugin-system';
import PinOffOutline from 'mdi-material-ui/PinOffOutline';
import PinOutline from 'mdi-material-ui/PinOutline';
import type { MouseEventHandler, ReactElement } from 'react';
import { useMemo, useState, useCallback, memo } from 'react';

import { VariableList } from '../Variables';
import { StickyTimeRangeControls } from './StickyTimeRangeControls';

const PIN_ICON_BUTTON_STYLE = {
  width: 'fit-content',
  height: 'fit-content',
};

interface DashboardStickyToolbarProps {
  initialVariableIsSticky?: boolean;
  sx?: SxProps<Theme>;
}

export const DashboardStickyToolbar = memo(function DashboardStickyToolbar(
  props: DashboardStickyToolbarProps,
): ReactElement {
  const [isPin, setIsPin] = useState(props.initialVariableIsSticky);

  const scrollTrigger = useScrollTrigger({ disableHysteresis: true });
  const isSticky = scrollTrigger && props.initialVariableIsSticky && isPin;

  const isBiggerThanMd = useMediaQuery(useTheme().breakpoints.up('md'));

  const { timeZone: contextTimeZone } = useTimeZone();
  const { timeZone, setTimeZone } = useTimeZoneParams(contextTimeZone);

  const appBarSx = useMemo(() => ({ backgroundColor: 'inherit', ...props.sx }), [props.sx]);
  const wrapperSx = useMemo(
    () => ({
      flexDirection: isBiggerThanMd ? 'row' : 'column',
    }),
    [isBiggerThanMd],
  );

  const variableListWrapperSx = useMemo(
    () => ({
      overflowX: !isSticky && isBiggerThanMd ? 'visible' : 'auto',
      // Firefox:
      scrollbarWidth: 'thin',
      // Safari and Chrome:
      '&::-webkit-scrollbar': {
        height: '8px',
        backgroundColor: (theme: Theme): string => theme.palette.grey['300'],
      },
      '&::-webkit-scrollbar-thumb': {
        background: (theme: Theme): string => theme.palette.grey['600'],
      },
    }),
    [isSticky, isBiggerThanMd],
  );

  const pinClickHandler: MouseEventHandler<HTMLButtonElement> = useCallback(() => setIsPin((prev) => !prev), []);

  return (
    // marginBottom={-1} counteracts the marginBottom={1} on every variable input.
    // The margin on the inputs is for spacing between inputs, but is not meant to add space to bottom of the container.
    <Box marginBottom={-1} data-testid="variable-list">
      <AppBar color="inherit" position={isSticky ? 'fixed' : 'static'} elevation={isSticky ? 4 : 0} sx={appBarSx}>
        <Box display="flex" justifyContent="space-between" sx={wrapperSx}>
          <Box
            display="flex"
            flexWrap={!isSticky && isBiggerThanMd ? 'wrap' : 'nowrap'}
            maxWidth={isSticky || !isBiggerThanMd ? '100vw' : '100%'}
            pt={1}
            pl={isSticky ? 1 : 0}
            mt={isSticky && isBiggerThanMd ? 0.5 : 0}
            ml={isSticky && isBiggerThanMd ? 0.5 : 0}
            sx={variableListWrapperSx}
            gap={1}
          >
            <VariableList />
            {props.initialVariableIsSticky && (
              <IconButton style={PIN_ICON_BUTTON_STYLE} onClick={pinClickHandler}>
                {isPin ? <PinOutline /> : <PinOffOutline />}
              </IconButton>
            )}
          </Box>
          {isSticky && (
            <StickyTimeRangeControls
              changeHandler={(tz: TimeZoneOption) => {
                setTimeZone(tz.value);
              }}
              isBiggerThanMd={isBiggerThanMd}
              timeZone={timeZone}
            />
          )}
        </Box>
      </AppBar>
    </Box>
  );
});
