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

import { Button, Divider, Stack, Typography, Grid2 as Grid } from '@mui/material';
import AddIcon from 'mdi-material-ui/Plus';
import type { FC } from 'react';
import { useState } from 'react';

import type { ValueMapping } from '../model';
import { useArrayItemKeys } from '../utils';
import { ValueMappingEditor } from './ValueMappingEditor';

export interface ValueMappingsEditorProps {
  mappings: ValueMapping[];
  onChange: (valueMappings: ValueMapping[]) => void;
}

export const ValueMappingsEditor: FC<ValueMappingsEditorProps> = ({ mappings, onChange }) => {
  const [valueMappings, setValueMappings] = useState<ValueMapping[]>(mappings);
  const { getKey, onDelete: onKeyDelete } = useArrayItemKeys();

  function handleValueMappingChange(index: number, mapping: ValueMapping): void {
    const updatedValueMapings = [...valueMappings];
    updatedValueMapings[index] = mapping;
    setValueMappings(updatedValueMapings);
    onChange(updatedValueMapings);
    onKeyDelete();
  }

  function handleAddValueMappingEditor(): void {
    const updatedValueMapings = [...valueMappings];
    updatedValueMapings.push({ kind: 'Value', spec: { result: { value: '' } } } as ValueMapping);
    setValueMappings(updatedValueMapings);
    onChange(updatedValueMapings);
    onKeyDelete();
  }

  function handleValueMappingDelete(index: number): void {
    const updatedValueMapings = [...valueMappings];
    updatedValueMapings.splice(index, 1);
    setValueMappings(updatedValueMapings);
    onChange(updatedValueMapings);
    onKeyDelete();
  }

  return (
    <Stack spacing={1}>
      <Grid container spacing={2}>
        <Grid size={{ xs: 5 }}>
          <Typography variant="subtitle1">Condition</Typography>
        </Grid>
        <Grid size={{ xs: 4 }}>
          <Typography variant="subtitle1">Display Text</Typography>
        </Grid>
        <Grid size={{ xs: 1 }} textAlign="center">
          <Typography variant="subtitle1">Color</Typography>
        </Grid>
        <Grid size={{ xs: 1 }}></Grid>
      </Grid>
      <Stack gap={1.5} divider={<Divider flexItem orientation="horizontal" />}>
        {valueMappings.map((mapping, i) => (
          <ValueMappingEditor
            key={getKey(i)}
            mapping={mapping}
            onChange={(updatedMapping: ValueMapping) => handleValueMappingChange(i, updatedMapping)}
            onDelete={() => handleValueMappingDelete(i)}
          />
        ))}
      </Stack>

      <Button variant="contained" startIcon={<AddIcon />} sx={{ marginTop: 1 }} onClick={handleAddValueMappingEditor}>
        Add value mappings
      </Button>
    </Stack>
  );
};
