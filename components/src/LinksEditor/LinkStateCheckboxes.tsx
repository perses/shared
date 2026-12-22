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

import { Checkbox, FormControlLabel } from '@mui/material';
import type { ReactElement } from 'react';

export interface LinkStateCheckboxesProps<T extends { keepTime?: boolean; includeVariables?: boolean }> {
  link: T;
  onChange: (link: T) => void;
}

/**
 * Checkboxes for the dashboard state a link carries over: the time range and the variables.
 * Render it inside a LinkEditorCheckboxRow.
 */
export function LinkStateCheckboxes<T extends { keepTime?: boolean; includeVariables?: boolean }>({
  link,
  onChange,
}: LinkStateCheckboxesProps<T>): ReactElement {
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
