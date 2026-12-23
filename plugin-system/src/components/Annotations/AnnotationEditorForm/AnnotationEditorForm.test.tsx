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

import { ChartsProvider, SnackbarProvider, testChartsTheme } from '@perses-dev/components';
import type { AnnotationSpec } from '@perses-dev/spec';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ValidationProvider } from '../../../context';
import { renderWithContext } from '../../../test';
import { AnnotationEditorForm } from './AnnotationEditorForm';

// The preview fetches the annotation data, which is out of scope here
vi.mock('./AnnotationPreview', () => ({
  AnnotationPreview: (): null => null,
}));

describe('AnnotationEditorForm', () => {
  it('removes the color when it is cleared', async () => {
    const annotation: AnnotationSpec = {
      display: { name: 'Deployments', color: '#ff0000' },
      plugin: { kind: 'StaticAnnotation', spec: {} },
    };
    const onSave = vi.fn();
    renderWithContext(
      <SnackbarProvider>
        <ChartsProvider chartsTheme={testChartsTheme}>
          <ValidationProvider>
            <AnnotationEditorForm
              initialAnnotationSpec={annotation}
              action="update"
              isDraft={false}
              onSave={onSave}
              onClose={vi.fn()}
            />
          </ValidationProvider>
        </ChartsProvider>
      </SnackbarProvider>,
    );

    await userEvent.click(await screen.findByRole('button', { name: 'change annotation color' }));
    // The clear button is the only one of the color picker without a label
    await userEvent.click(within(screen.getByTestId('options color picker')).getByRole('button', { name: '' }));

    expect(screen.queryByRole('button', { name: 'change annotation color', hidden: true })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ display: expect.not.objectContaining({ color: expect.anything() }) }),
    );
  });
});
