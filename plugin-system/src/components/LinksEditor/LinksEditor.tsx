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
  Alert,
  Button,
  Divider,
  FormControl,
  FormHelperText,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Typography,
} from '@mui/material';
import { isTagLink, toURLLink, URLLinkEditor } from '@perses-dev/components';
import type { Link, LinkPlacement, URLLink } from '@perses-dev/spec';
import CloseIcon from 'mdi-material-ui/Close';
import PlusIcon from 'mdi-material-ui/Plus';
import type { HTMLAttributes, ReactElement } from 'react';
import { Fragment } from 'react';
import type { Control } from 'react-hook-form';
import { Controller, useFieldArray } from 'react-hook-form';

import type { PanelEditorValues } from '../../model';
import { TAG_LINK_NOT_SUPPORTED } from '../../schema/panel';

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
      <IconButton style={{ width: 'fit-content', height: 'fit-content' }} onClick={() => append({ ...EMPTY_URL_LINK })}>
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
  if (isTagLink(link)) {
    return (
      <Alert
        severity="warning"
        sx={{ flexGrow: 1 }}
        action={
          <Button color="inherit" size="small" onClick={() => onChange(toURLLink(link))}>
            Convert to URL link
          </Button>
        }
      >
        {TAG_LINK_NOT_SUPPORTED}
      </Alert>
    );
  }

  return (
    <Stack gap={1} flexGrow={1} minWidth={0}>
      <PlacementField index={index} link={link} onChange={onChange} />
      <URLLinkEditor link={link} urlError={errorMessage} onBlur={onBlur} onChange={onChange} />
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
