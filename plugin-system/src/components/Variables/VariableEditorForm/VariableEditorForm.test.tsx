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

import { SnackbarProvider } from '@perses-dev/components';
import type { VariableDefinition } from '@perses-dev/spec';
import type { UseQueryResult } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ValidationProvider } from '../../../context';
import type { VariableOption } from '../../../model';
import { renderWithContext } from '../../../test';
import type * as VariableModel from '../variable-model';
import { VariableEditorForm } from './VariableEditorForm';

vi.mock('../variable-model', async (importOriginal) => ({
  ...(await importOriginal<typeof VariableModel>()),
  useListVariablePluginValues: (): Partial<UseQueryResult<VariableOption[]>> => ({
    data: [],
    isFetching: false,
    error: null,
  }),
}));

const definition: VariableDefinition = {
  kind: 'ListVariable',
  spec: {
    name: 'job',
    allowAllValue: false,
    allowMultiple: false,
    capturingRegexp: 'abc',
    plugin: { kind: 'ErnieVariable1', spec: {} },
  },
};

describe('VariableEditorForm', () => {
  it('removes the capturing regexp when the field is cleared', async () => {
    const onSave = vi.fn();
    renderWithContext(
      <SnackbarProvider>
        <ValidationProvider>
          <VariableEditorForm
            initialVariableDefinition={definition}
            action="update"
            isDraft={false}
            onSave={onSave}
            onClose={vi.fn()}
          />
        </ValidationProvider>
      </SnackbarProvider>,
    );
    const input = await screen.findByLabelText('Capturing Regexp Filter');
    expect(input).toHaveValue('abc');

    await userEvent.clear(input);
    expect(input).toHaveValue('');

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ spec: expect.not.objectContaining({ capturingRegexp: expect.anything() }) }),
    );
  });
});
