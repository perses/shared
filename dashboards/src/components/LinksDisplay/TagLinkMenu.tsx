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
import {
  DashboardResourceStoreContext,
  useListDashboards,
  useReplaceVariablesInString,
} from '@perses-dev/plugin-system';
import type { TimeRangeValue } from '@perses-dev/spec';
import LaunchIcon from 'mdi-material-ui/Launch';
import type { MouseEvent, ReactElement } from 'react';
import { useContext, useState } from 'react';

import { useDashboard } from '../../context';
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
  const { dashboard } = useDashboard();
  const name = useReplaceVariablesInString(link.name) || link.name || 'Dashboards';
  const tooltip = useReplaceVariablesInString(link.tooltip);
  const project = 'project' in dashboard.metadata ? dashboard.metadata.project : '';

  const handleOpen = (event: MouseEvent<HTMLElement>): void => {
    event.stopPropagation();
    event.preventDefault();
    setAnchorEl(event.currentTarget);
  };

  const handleClose = (): void => {
    setAnchorEl(null);
  };

  const popup = anchorEl && (
    <TagLinkMenuPopup
      anchorEl={anchorEl}
      link={link}
      project={project}
      currentName={dashboard.metadata.name}
      onClose={handleClose}
    />
  );

  if (appearance === 'item') {
    return (
      <>
        <MenuItem onClick={handleOpen}>{name}</MenuItem>
        {popup}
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
        {popup}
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
      {popup}
    </>
  );
}

interface TagLinkMenuPopupProps {
  anchorEl: HTMLElement;
  link: DashboardLink;
  project: string;
  currentName: string;
  onClose: () => void;
}

function TagLinkMenuPopup(props: TagLinkMenuPopupProps): ReactElement {
  return (
    <WithTimeRange enabled={props.link.keepTime === true}>
      {(timeRange) => (
        <WithVariables enabled={props.link.includeVariables === true}>
          {(variables) => <TagLinkMenuFrame {...props} timeRange={timeRange} variables={variables} />}
        </WithVariables>
      )}
    </WithTimeRange>
  );
}

function TagLinkMenuFrame({
  anchorEl,
  link,
  project,
  currentName,
  onClose,
  timeRange,
  variables,
}: TagLinkMenuPopupProps & {
  timeRange?: TimeRangeValue;
  variables?: VariableStateMap;
}): ReactElement {
  const store = useContext(DashboardResourceStoreContext);
  const tags = link.tags ?? [];
  const query = useListDashboards(
    { project, tags },
    { enabled: store !== undefined && project !== '' && tags.length > 0 },
  );
  const targets = query.data === undefined ? [] : tagLinkTargets(query.data, { project, name: currentName });
  const linkState = {
    keepTime: link.keepTime === true && timeRange !== undefined,
    includeVariables: link.includeVariables === true && variables !== undefined,
    timeRange,
    variables,
  };
  const items = tagLinkMenuItems({
    project,
    pending: store !== undefined && query.isFetching,
    failed: store === undefined || query.isError,
    targets,
    targetBlank: link.targetBlank === true,
    href: (target) => {
      const base = store?.buildDashboardUrl({ project: target.project, name: target.name });
      if (!base) {
        return undefined;
      }
      return appendLinkState(base, linkState);
    },
  });

  return (
    <Menu anchorEl={anchorEl} open onClose={onClose} onClick={(event) => event.stopPropagation()}>
      {items}
    </Menu>
  );
}

function tagLinkMenuItems(input: {
  project: string;
  pending: boolean;
  failed: boolean;
  targets: TagLinkTarget[];
  targetBlank: boolean;
  href: (target: TagLinkTarget) => string | undefined;
}): ReactElement[] {
  const entries = input.targets.flatMap((target) => {
    const href = input.href(target);
    return href ? [{ target, href }] : [];
  });
  if (input.project === '' || (!input.pending && !input.failed && input.targets.length === 0)) {
    return [
      <MenuItem key="empty" disabled>
        No matching dashboards
      </MenuItem>,
    ];
  }
  if (input.pending) {
    return [
      <MenuItem key="loading" disabled>
        Loading…
      </MenuItem>,
    ];
  }
  if (input.failed || entries.length === 0) {
    return [
      <MenuItem key="error" disabled>
        Could not load dashboards
      </MenuItem>,
    ];
  }
  return entries.map(({ target, href }) => (
    <MenuItem
      key={`${target.project}/${target.name}`}
      component="a"
      href={href}
      target={input.targetBlank ? '_blank' : undefined}
      rel={input.targetBlank ? 'noopener noreferrer' : undefined}
    >
      {target.label}
    </MenuItem>
  ));
}
