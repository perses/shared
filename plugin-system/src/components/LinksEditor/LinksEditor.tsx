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

import {
  Checkbox,
  Divider,
  FormControl,
  FormControlLabel,
  FormHelperText,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { isTagLink, LinkEditorCheckboxRow, LinkEditorForm } from '@perses-dev/components';
import type { Link, LinkPlacement, TagLink, URLLink } from '@perses-dev/spec';
import CloseIcon from 'mdi-material-ui/Close';
import PlusIcon from 'mdi-material-ui/Plus';
import type { HTMLAttributes, ReactElement } from 'react';
import { Fragment, useState } from 'react';
import type { Control } from 'react-hook-form';
import { Controller, useFieldArray } from 'react-hook-form';

import type { PanelEditorValues } from '../../model';

export interface LinksEditorProps extends HTMLAttributes<HTMLDivElement> {
  control: Control<PanelEditorValues>;
}

export function LinksEditor({ control, ...props }: LinksEditorProps): ReactElement {
  const { fields, append, remove } = useFieldArray({
    control: control,
    name: 'panelDefinition.spec.links',
  });

  return (
    <Stack {...props} gap={3}>
      {fields && fields.length > 0 ? (
        fields.map((field, index) => (
          <Fragment key={field.id}>
            <Stack direction="row" gap={1} alignItems="center">
              <LinkControl control={control} index={index} />
              <IconButton
                aria-label="Remove link"
                style={{ width: 'fit-content', height: 'fit-content' }}
                onClick={() => remove(index)}
              >
                <CloseIcon />
              </IconButton>
            </Stack>
            <Divider />
          </Fragment>
        ))
      ) : (
        <Typography variant="subtitle1" mb={2} fontStyle="italic">
          No links defined
        </Typography>
      )}
      <IconButton
        style={{ width: 'fit-content', height: 'fit-content' }}
        onClick={() => append({ url: '', name: '', tooltip: '', renderVariables: false, targetBlank: false })}
      >
        <PlusIcon />
      </IconButton>
    </Stack>
  );
}

const EMPTY_URL_LINK: URLLink = { url: '', name: '', tooltip: '', renderVariables: false, targetBlank: false };

function LinkControl({ control, index }: { control: Control<PanelEditorValues>; index: number }): ReactElement {
  return (
    <Controller
      control={control}
      name={`panelDefinition.spec.links.${index}`}
      render={({ field, field: { value }, fieldState }) => (
        <LinkFields
          index={index}
          link={value ?? EMPTY_URL_LINK}
          errorMessage={fieldState.error?.message}
          onBlur={field.onBlur}
          onChange={field.onChange}
        />
      )}
    />
  );
}

function LinkFields({
  index,
  link,
  errorMessage,
  onBlur,
  onChange,
}: {
  index: number;
  link: Link;
  errorMessage?: string;
  onBlur: () => void;
  onChange: (link: Link) => void;
}): ReactElement {
  const [kind, setKind] = useState<'url' | 'tags'>(isTagLink(link) ? 'tags' : 'url');
  const tagErrors = kind === 'tags' ? tagFieldErrors(link, errorMessage) : undefined;

  return (
    <Stack gap={1} flexGrow={1} minWidth={0}>
      <Stack direction="row" gap={1}>
        <FormControl fullWidth sx={{ flex: 1, minWidth: 0 }}>
          <InputLabel id={`panel-link-kind-${index}`}>Kind</InputLabel>
          <Select
            labelId={`panel-link-kind-${index}`}
            label="Kind"
            value={kind}
            onChange={(event) => {
              const next = event.target.value === 'tags' ? 'tags' : 'url';
              setKind(next);
              onChange(next === 'tags' ? toTagLink(link) : toURLLink(link));
            }}
          >
            <MenuItem value="url">URL</MenuItem>
            <MenuItem value="tags">Dashboards by tag</MenuItem>
          </Select>
        </FormControl>
        <PlacementField index={index} link={link} onChange={onChange} />
      </Stack>
      {kind === 'tags' ? (
        <TagLinkFields
          link={asTagLink(link)}
          nameError={tagErrors?.name}
          tagsError={tagErrors?.tags}
          onBlur={onBlur}
          onChange={onChange}
        />
      ) : (
        <URLLinkFields link={asURLLink(link)} errorMessage={errorMessage} onBlur={onBlur} onChange={onChange} />
      )}
    </Stack>
  );
}

function PlacementField({
  index,
  link,
  onChange,
}: {
  index: number;
  link: Link;
  onChange: (link: Link) => void;
}): ReactElement {
  const placement: LinkPlacement = link.placement ?? 'header';
  return (
    <FormControl fullWidth sx={{ flex: 1, minWidth: 0 }}>
      <InputLabel id={`panel-link-placement-${index}`}>Show link in</InputLabel>
      <Select
        labelId={`panel-link-placement-${index}`}
        label="Show link in"
        value={placement}
        onChange={(event) => {
          const { placement: _previous, ...rest } = link;
          // An omitted placement means header, so keep the stored link unchanged for the default.
          onChange(event.target.value === 'data' ? { ...rest, placement: 'data' } : rest);
        }}
      >
        <MenuItem value="header">Panel header menu</MenuItem>
        <MenuItem value="data">Panel data</MenuItem>
      </Select>
      {placement === 'data' && (
        <FormHelperText>
          Drawn on each data item (for example a bar chart category) by panels that support it.
        </FormHelperText>
      )}
    </FormControl>
  );
}

function tagFieldErrors(link: Link, schemaMessage?: string): { name?: string; tags?: string } {
  const tags = (link.tags ?? []).filter((tag) => tag.trim() !== '');
  if (tags.length === 0) {
    return { tags: 'At least one tag is required' };
  }
  if ((link.name ?? '').trim() === '') {
    return { name: schemaMessage || 'Name is required' };
  }
  if (schemaMessage) {
    return { tags: schemaMessage };
  }
  return {};
}

function asTagLink(link: Link): TagLink {
  if (isTagLink(link)) {
    return link;
  }
  return toTagLink(link);
}

function asURLLink(link: Link): URLLink {
  if (!isTagLink(link)) {
    return link;
  }
  return toURLLink(link);
}

function toTagLink(link: Link): TagLink {
  return {
    name: link.name ?? '',
    tags: isTagLink(link) ? link.tags : [],
    tooltip: link.tooltip,
    targetBlank: link.targetBlank,
    keepTime: link.keepTime,
    includeVariables: link.includeVariables,
    placement: link.placement,
  };
}

function toURLLink(link: Link): URLLink {
  return {
    url: isTagLink(link) ? '' : link.url,
    name: link.name,
    tooltip: link.tooltip,
    renderVariables: isTagLink(link) ? false : link.renderVariables,
    targetBlank: link.targetBlank,
    keepTime: link.keepTime,
    includeVariables: link.includeVariables,
    placement: link.placement,
  };
}

function URLLinkFields({
  link,
  errorMessage,
  onBlur,
  onChange,
}: {
  link: URLLink;
  errorMessage?: string;
  onBlur: () => void;
  onChange: (link: URLLink) => void;
}): ReactElement {
  return (
    <LinkEditorForm
      mode="inline"
      url={{
        onBlur,
        value: link.url ?? '',
        label: 'URL',
        error: { hasError: errorMessage !== undefined, helperText: errorMessage },
        onChange: (url) => {
          onChange({ ...link, url });
        },
      }}
      newTabOpen={{
        onBlur,
        value: !!link.targetBlank,
        onChange: (targetBlank) => {
          onChange({ ...link, targetBlank });
        },
        label: 'Open in new tab',
      }}
      name={{
        onBlur,
        value: link.name ?? '',
        label: 'Name',
        onChange: (name) => {
          onChange({ ...link, name });
        },
      }}
      renderVariables={{
        onBlur,
        value: !!link.renderVariables,
        label: 'Render variables',
        onChange: (renderVariables) => {
          onChange({ ...link, renderVariables });
        },
      }}
      tooltip={{
        onBlur,
        value: link.tooltip ?? '',
        label: 'Tooltip',
        onChange: (tooltip) => {
          onChange({ ...link, tooltip });
        },
      }}
      additionalCheckboxes={<LinkStateCheckboxes link={link} onChange={onChange} />}
    />
  );
}

function TagLinkFields({
  link,
  nameError,
  tagsError,
  onBlur,
  onChange,
}: {
  link: TagLink;
  nameError?: string;
  tagsError?: string;
  onBlur: () => void;
  onChange: (link: TagLink) => void;
}): ReactElement {
  const [tagsText, setTagsText] = useState(link.tags.join(', '));
  return (
    <Stack gap={2}>
      <TextField
        label="Tags"
        value={tagsText}
        error={tagsError !== undefined}
        onBlur={onBlur}
        helperText={tagsError ?? 'Comma-separated. A dashboard must have every tag.'}
        onChange={(event) => {
          const text = event.target.value;
          setTagsText(text);
          onChange({
            ...link,
            tags: text
              .split(',')
              .map((tag) => tag.trim())
              .filter((tag) => tag.length > 0),
          });
        }}
      />
      <Stack direction="row" gap={1}>
        <TextField
          sx={{ flex: 1, minWidth: 0 }}
          label="Name"
          value={link.name}
          error={nameError !== undefined}
          helperText={nameError}
          onBlur={onBlur}
          onChange={(event) => onChange({ ...link, name: event.target.value })}
        />
        <TextField
          sx={{ flex: 1, minWidth: 0 }}
          label="Tooltip"
          value={link.tooltip ?? ''}
          onBlur={onBlur}
          onChange={(event) => onChange({ ...link, tooltip: event.target.value })}
        />
      </Stack>
      <LinkEditorCheckboxRow>
        <FormControlLabel
          label="Open in new tab"
          control={
            <Checkbox
              checked={link.targetBlank === true}
              onChange={(event) => onChange({ ...link, targetBlank: event.target.checked })}
            />
          }
        />
        <LinkStateCheckboxes link={link} onChange={onChange} />
      </LinkEditorCheckboxRow>
    </Stack>
  );
}

function LinkStateCheckboxes<T extends Link>({
  link,
  onChange,
}: {
  link: T;
  onChange: (link: T) => void;
}): ReactElement {
  return (
    <>
      <FormControlLabel
        label="Keep current time range"
        control={
          <Checkbox
            checked={link.keepTime === true}
            onChange={(event) => onChange({ ...link, keepTime: event.target.checked })}
          />
        }
      />
      <FormControlLabel
        label="Include current variables"
        control={
          <Checkbox
            checked={link.includeVariables === true}
            onChange={(event) => onChange({ ...link, includeVariables: event.target.checked })}
          />
        }
      />
    </>
  );
}
