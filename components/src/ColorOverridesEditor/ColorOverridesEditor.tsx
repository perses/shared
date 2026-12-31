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

import { Button, IconButton, Stack, TextField } from '@mui/material';
import DeleteIcon from 'mdi-material-ui/DeleteOutline';
import AddIcon from 'mdi-material-ui/Plus';
import type { ReactElement } from 'react';
import { useState } from 'react';

import { OptionsColorPicker } from '../ColorPicker';
import type { ColorOverride } from '../model/color-overrides';
import { OptionsEditorGroup } from '../OptionsEditorLayout';

export interface ColorOverridesEditorProps {
  /** Ordered overrides. The first matching pattern takes precedence. */
  value?: readonly ColorOverride[];
  /** Receives the complete updated list without mutating the existing value. */
  onChange: (overrides: ColorOverride[]) => void;
}

const DEFAULT_COLOR_VALUE = '#555';
const EMPTY_OVERRIDES: readonly ColorOverride[] = [];

/** Controlled settings group for adding, editing, and removing regex color overrides. */
export function ColorOverridesEditor({ value = EMPTY_OVERRIDES, onChange }: ColorOverridesEditorProps): ReactElement {
  const [rowIds, setRowIds] = useState(() => ({
    ids: value.map((_, i) => i),
    nextId: value.length,
  }));
  if (rowIds.ids.length !== value.length) {
    const ids = rowIds.ids.slice(0, value.length);
    let nextId = rowIds.nextId;
    while (ids.length < value.length) {
      ids.push(nextId++);
    }
    setRowIds({ ids, nextId });
  }

  const addOverride = (): void => {
    setRowIds(({ ids, nextId }) => ({ ids: [...ids, nextId], nextId: nextId + 1 }));
    onChange([...value, { regex: '', color: DEFAULT_COLOR_VALUE }]);
  };

  const removeOverride = (index: number): void => {
    setRowIds((previous) => ({ ...previous, ids: previous.ids.filter((_, i) => i !== index) }));
    onChange(value.filter((_, i) => i !== index));
  };

  const updateOverride = (index: number, update: Partial<ColorOverride>): void => {
    onChange(value.map((override, i) => (i === index ? { ...override, ...update } : override)));
  };

  return (
    <OptionsEditorGroup title="Color Overrides">
      {value.map((override, i) => (
        <Stack key={rowIds.ids[i]} direction="row" alignItems="center" spacing={1}>
          <TextField
            size="small"
            label="Regex"
            value={override.regex}
            onChange={(e) => updateOverride(i, { regex: e.target.value })}
            sx={{ flexGrow: 1 }}
          />
          <OptionsColorPicker
            label={override.regex || `Color override n°${i + 1}`}
            color={override.color || DEFAULT_COLOR_VALUE}
            onColorChange={(color) => updateOverride(i, { color })}
          />
          <IconButton aria-label={`delete color override n°${i + 1}`} onClick={() => removeOverride(i)}>
            <DeleteIcon />
          </IconButton>
        </Stack>
      ))}
      <Button variant="outlined" startIcon={<AddIcon />} onClick={addOverride}>
        Add Color Override
      </Button>
    </OptionsEditorGroup>
  );
}
