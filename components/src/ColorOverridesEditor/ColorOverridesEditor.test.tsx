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
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { useState } from 'react';

import { ChartsProvider } from '../context';
import type { ColorOverride } from '../model/color-overrides';
import { testChartsTheme } from '../test-utils';
import { ColorOverridesEditor } from './ColorOverridesEditor';

function renderEditor(value?: readonly ColorOverride[], onChange = vi.fn()): void {
  render(
    <ChartsProvider chartsTheme={testChartsTheme}>
      <ColorOverridesEditor value={value} onChange={onChange} />
    </ChartsProvider>,
  );
}

function StatefulEditor({ initialValue }: { initialValue: ColorOverride[] }): ReactElement {
  const [value, setValue] = useState(initialValue);
  return (
    <ChartsProvider chartsTheme={testChartsTheme}>
      <ColorOverridesEditor value={value} onChange={setValue} />
    </ChartsProvider>
  );
}

describe('ColorOverridesEditor', () => {
  const overrides: ColorOverride[] = [
    { regex: 'errors', color: '#ff0000' },
    { regex: 'warnings', color: '#ffff00' },
  ];

  it('adds an override when no value is supplied', () => {
    const onChange = vi.fn();
    renderEditor(undefined, onChange);
    userEvent.click(screen.getByRole('button', { name: 'Add Color Override' }));
    expect(onChange).toHaveBeenCalledWith([{ regex: '', color: '#555' }]);
  });

  it('appends overrides without mutating existing entries', () => {
    const onChange = vi.fn();
    const value = Object.freeze([...overrides]);
    renderEditor(value, onChange);
    userEvent.click(screen.getByRole('button', { name: 'Add Color Override' }));
    expect(onChange).toHaveBeenCalledWith([...overrides, { regex: '', color: '#555' }]);
    expect(value).toHaveLength(2);
  });

  it('removes only the selected override', () => {
    const onChange = vi.fn();
    renderEditor(overrides, onChange);
    userEvent.click(screen.getByRole('button', { name: 'delete color override n°1' }));
    expect(onChange).toHaveBeenCalledWith([overrides[1]]);
    expect(overrides).toHaveLength(2);
  });

  it('updates a regex without changing its color or other overrides', () => {
    const onChange = vi.fn();
    renderEditor(overrides, onChange);
    const input = screen.getByDisplayValue('errors');
    userEvent.type(input, '$');
    expect(onChange).toHaveBeenLastCalledWith([{ regex: 'errors$', color: '#ff0000' }, overrides[1]]);
    expect(overrides[0]?.regex).toBe('errors');
  });

  it('updates a color without changing its regex or other overrides', () => {
    const onChange = vi.fn();
    renderEditor(overrides, onChange);
    userEvent.click(screen.getByRole('button', { name: 'change errors color' }));
    userEvent.click(screen.getByRole('button', { name: 'change color to #d32f2f' }));
    expect(onChange).toHaveBeenCalledWith([{ regex: 'errors', color: '#d32f2f' }, overrides[1]]);
    expect(overrides[0]?.color).toBe('#ff0000');
  });

  it('supports removing the last override and labels empty patterns', () => {
    const onChange = vi.fn();
    renderEditor([{ regex: '', color: '#555' }], onChange);
    expect(screen.getByRole('button', { name: 'change Color override n°1 color' })).toBeVisible();
    userEvent.click(screen.getByRole('button', { name: 'delete color override n°1' }));
    expect(onChange).toHaveBeenCalledWith([]);
  });

  it('preserves the remaining input when an earlier row is deleted', () => {
    render(<StatefulEditor initialValue={overrides} />);
    const remainingInput = screen.getByDisplayValue('warnings');
    userEvent.click(screen.getByRole('button', { name: 'delete color override n°1' }));
    expect(screen.getByDisplayValue('warnings')).toBe(remainingInput);
    userEvent.type(remainingInput, '$');
    expect(remainingInput).toHaveValue('warnings$');
  });

  it('keeps duplicate rows distinct and preserves existing inputs when adding', () => {
    render(
      <StatefulEditor
        initialValue={[
          { regex: '', color: '#555' },
          { regex: '', color: '#555' },
        ]}
      />,
    );
    const inputs = screen.getAllByRole('textbox', { name: 'Regex' });
    userEvent.click(screen.getByRole('button', { name: 'delete color override n°1' }));
    expect(screen.getByRole('textbox', { name: 'Regex' })).toBe(inputs[1]);
    userEvent.click(screen.getByRole('button', { name: 'Add Color Override' }));
    const updatedInputs = screen.getAllByRole('textbox', { name: 'Regex' });
    expect(updatedInputs).toHaveLength(2);
    expect(updatedInputs[0]).toBe(inputs[1]);
    expect(updatedInputs[1]).not.toBe(inputs[0]);
  });

  it('reconciles row IDs when the parent resets or appends overrides', () => {
    const onChange = vi.fn();
    const editor = (value: readonly ColorOverride[]): ReactElement => (
      <ChartsProvider chartsTheme={testChartsTheme}>
        <ColorOverridesEditor value={value} onChange={onChange} />
      </ChartsProvider>
    );
    const { rerender } = render(editor(overrides));
    const firstInput = screen.getByDisplayValue('errors');
    rerender(editor([...overrides, { regex: 'info', color: '#555' }]));
    expect(screen.getAllByRole('textbox', { name: 'Regex' })).toHaveLength(3);
    expect(screen.getByDisplayValue('errors')).toBe(firstInput);
    rerender(editor([]));
    expect(screen.queryByRole('textbox', { name: 'Regex' })).not.toBeInTheDocument();
    rerender(editor(overrides));
    expect(screen.getByDisplayValue('errors')).not.toBe(firstInput);
  });
});
