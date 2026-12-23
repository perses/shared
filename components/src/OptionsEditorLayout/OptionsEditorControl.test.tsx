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

import { render, screen } from '@testing-library/react';

import { OptionsEditorControl } from './OptionsEditorControl';

describe('OptionsEditorControl', () => {
  it('gives the description help button an accessible name', () => {
    render(
      <OptionsEditorControl
        label="Refresh interval"
        control={<input />}
        description="How often the panel refreshes."
      />,
    );

    const helpButton = screen.getByRole('button', { name: 'More information about Refresh interval' });
    expect(helpButton).toBeInTheDocument();
    expect(helpButton.querySelector('[aria-describedby="info-tooltip"]')).toBeNull();
  });

  it('falls back to a generic accessible name when the label is not a string', () => {
    render(<OptionsEditorControl label={<span>Refresh interval</span>} control={<input />} description="Help text." />);

    expect(screen.getByRole('button', { name: 'More information' })).toBeInTheDocument();
  });

  it('does not render a help button without a description', () => {
    render(<OptionsEditorControl label="Refresh interval" control={<input />} />);

    expect(screen.queryByRole('button')).toBeNull();
  });
});
