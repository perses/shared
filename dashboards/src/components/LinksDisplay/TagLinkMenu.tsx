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

import type { Theme } from '@mui/material';
import { Chip, IconButton, Menu, MenuItem } from '@mui/material';
import { InfoTooltip } from '@perses-dev/components';
import type { VariableStateMap } from '@perses-dev/plugin-system';
import { useBuildDashboardUrl, useListDashboards, useReplaceVariablesInString } from '@perses-dev/plugin-system';
import type { TimeRangeValue } from '@perses-dev/spec';
import LaunchIcon from 'mdi-material-ui/Launch';
import type { MouseEvent, ReactElement } from 'react';
import { useState } from 'react';

import { useCurrentDashboardRef } from '../../context';
import { usePanelHoverLock } from '../Panel/panel-hover-lock';
import type { DashboardLink } from './dashboard-link';
import { WithTimeRange, WithVariables } from './link-state';
import type { TagLinkTarget } from './tag-links';
import { appendLinkState, tagLinkTargets } from './tag-links';

type TagLinkAppearance = 'chip' | 'button' | 'item';

export function TagLinkMenu({
  link,
  appearance,
}: {
  link: DashboardLink;
  appearance: TagLinkAppearance;
}): ReactElement {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  usePanelHoverLock(anchorEl !== null);
  const name = useReplaceVariablesInString(link.name) || link.name || 'Dashboards';
  const tooltip = useReplaceVariablesInString(link.tooltip);

  const handleOpen = (event: MouseEvent<HTMLElement>): void => {
    event.stopPropagation();
    event.preventDefault();
    setAnchorEl(event.currentTarget);
  };

  const handleClose = (): void => {
    setAnchorEl(null);
  };

  const menu = (
    <Menu
      anchorEl={anchorEl}
      open={anchorEl !== null}
      onClose={handleClose}
      onClick={(event) => event.stopPropagation()}
    >
      <TagLinkMenuItems link={link} />
    </Menu>
  );

  if (appearance === 'item') {
    return (
      <>
        <MenuItem onClick={handleOpen}>{name}</MenuItem>
        {menu}
      </>
    );
  }

  if (appearance === 'button') {
    return (
      <>
        <InfoTooltip description={tooltip || name} enterDelay={100}>
          <IconButton
            aria-label={name}
            size="small"
            onClick={handleOpen}
            sx={(theme) => ({ borderRadius: theme.shape.borderRadius, padding: '4px' })}
          >
            <LaunchIcon fontSize="inherit" sx={{ color: (theme: Theme) => theme.palette.text.secondary }} />
          </IconButton>
        </InfoTooltip>
        {menu}
      </>
    );
  }

  return (
    <>
      <InfoTooltip description={tooltip || name} enterDelay={100}>
        <Chip
          label={name}
          clickable
          size="medium"
          onClick={handleOpen}
          icon={<LaunchIcon color="inherit" fontSize="small" />}
          sx={(theme) => ({ height: theme.spacing(3) })}
        />
      </InfoTooltip>
      {menu}
    </>
  );
}

function TagLinkMenuItems({ link, autoFocus }: { link: DashboardLink; autoFocus?: boolean }): ReactElement {
  const current = useCurrentDashboardRef();
  const tags = link.tags ?? [];
  const enabled = current.project !== '' && tags.length > 0;
  const query = useListDashboards({ project: current.project, tags }, { enabled });
  const buildDashboardUrl = useBuildDashboardUrl();

  if (!enabled) {
    return <DisabledMenuItem focused={autoFocus}>No matching dashboards</DisabledMenuItem>;
  }
  if (query.isPending) {
    return <DisabledMenuItem focused={autoFocus}>Loading…</DisabledMenuItem>;
  }
  if (query.isError) {
    return <DisabledMenuItem focused={autoFocus}>Could not load dashboards</DisabledMenuItem>;
  }

  const targets = tagLinkTargets(query.data ?? [], { project: current.project, name: current.name });
  if (targets.length === 0) {
    return <DisabledMenuItem focused={autoFocus}>No matching dashboards</DisabledMenuItem>;
  }

  return (
    <WithTimeRange enabled={link.keepTime === true}>
      {(timeRange) => (
        <WithVariables enabled={link.includeVariables === true}>
          {(variables) => (
            <>
              {targets.map((target, index) => (
                <TagLinkMenuEntry
                  key={`${target.project}/${target.name}`}
                  target={target}
                  focused={index === 0 ? autoFocus : undefined}
                  targetBlank={link.targetBlank === true}
                  href={dashboardHref(buildDashboardUrl, target, {
                    keepTime: timeRange !== undefined,
                    includeVariables: variables !== undefined,
                    timeRange,
                    variables,
                  })}
                />
              ))}
            </>
          )}
        </WithVariables>
      )}
    </WithTimeRange>
  );
}

function DisabledMenuItem({ focused, children }: { focused?: boolean; children: string }): ReactElement {
  return (
    <MenuItem {...menuAutoFocus(focused)} disabled>
      {children}
    </MenuItem>
  );
}

// MenuList clones its first child and sets this prop. The attribute is the menu focus, not page load focus.
function menuAutoFocus(autoFocus?: boolean): { autoFocus?: true } {
  return autoFocus ? { autoFocus: true } : {};
}

function dashboardHref(
  buildDashboardUrl: (params: { project: string; name: string }) => string | undefined,
  target: TagLinkTarget,
  linkState: {
    keepTime: boolean;
    includeVariables: boolean;
    timeRange?: TimeRangeValue;
    variables?: VariableStateMap;
  },
): string | undefined {
  const base = buildDashboardUrl({ project: target.project, name: target.name });
  if (!base) {
    return undefined;
  }
  return appendLinkState(base, linkState);
}

function TagLinkMenuEntry({
  target,
  href,
  focused,
  targetBlank,
}: {
  target: TagLinkTarget;
  href: string | undefined;
  focused?: boolean;
  targetBlank: boolean;
}): ReactElement {
  if (!href) {
    return (
      <MenuItem {...menuAutoFocus(focused)} disabled>
        {target.label}
      </MenuItem>
    );
  }
  return (
    <MenuItem
      {...menuAutoFocus(focused)}
      component="a"
      href={href}
      target={targetBlank ? '_blank' : undefined}
      rel={targetBlank ? 'noopener noreferrer' : undefined}
    >
      {target.label}
    </MenuItem>
  );
}
