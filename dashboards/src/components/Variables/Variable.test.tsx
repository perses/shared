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

import { TimeRangeProviderBasic } from '@perses-dev/plugin-system';
import type { ListVariableDefinition, VariableDefinition } from '@perses-dev/spec';
import { DEFAULT_ALL_VALUE } from '@perses-dev/spec';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';

import { VariableProvider, useVariableDefinitionStates } from '../../context';
import { renderWithContext } from '../../test';
import { Variable } from './Variable';

const REGIONS = ['eu-west', 'eu-central', 'us-east', 'us-west'];

function listVariable(spec: Partial<ListVariableDefinition['spec']> = {}): ListVariableDefinition {
  return {
    kind: 'ListVariable',
    spec: {
      name: 'region',
      allowMultiple: false,
      allowAllValue: false,
      plugin: { kind: 'StaticListVariable', spec: { values: REGIONS } },
      ...spec,
    },
  };
}

function textVariable(constant = false): VariableDefinition {
  return { kind: 'TextVariable', spec: { name: 'namespace', value: 'default', constant } };
}

/** The raw stored value, before the All value is expanded into every option. */
function CurrentValue({ name }: { name: string }): ReactElement {
  const value = useVariableDefinitionStates([name])[name]?.value;
  return <output data-testid="value">{JSON.stringify(value ?? null)}</output>;
}

/** Mounts the `next` implementation unless `nextComponents` is `false`. */
function renderVariable(
  definition: VariableDefinition,
  initialValues?: Record<string, string | string[]>,
  nextComponents = true,
): void {
  const name = definition.spec.name;
  renderWithContext(
    <TimeRangeProviderBasic initialTimeRange={{ pastDuration: '30m' }}>
      <VariableProvider initialVariableDefinitions={[definition]} initialVariableValues={initialValues}>
        <Variable name={name} />
        <CurrentValue name={name} />
      </VariableProvider>
    </TimeRangeProviderBasic>,
    { nextComponents },
  );
}

const currentValue = (): unknown => JSON.parse(screen.getByTestId('value').textContent ?? 'null');
const expectValue = (expected: unknown): Promise<void> => waitFor(() => expect(currentValue()).toEqual(expected));
const selectAll = (): HTMLElement => screen.getByRole('option', { name: /Selected$/ });

async function openList(name: string, typed?: string): Promise<HTMLElement> {
  const trigger = screen.getByRole('combobox', { name });
  await (typed ? userEvent.type(trigger, typed) : userEvent.click(trigger));
  await screen.findAllByRole('option');
  return trigger;
}

/** jsdom's `userEvent.click` in the Combobox popup commits twice (pick, then un-pick). */
const pick = (element: HTMLElement): void => {
  fireEvent.pointerDown(element);
  fireEvent.click(element);
};

describe('Variable', () => {
  describe('implementation switch', () => {
    it('renders the next Select when a ComponentsProvider is mounted', () => {
      renderVariable(listVariable());
      expect(screen.getByRole('combobox', { name: 'region' })).toHaveClass('ps-Select__input');
      expect(document.querySelector('.MuiAutocomplete-root')).toBeNull();
    });

    it('falls back to the MUI Autocomplete without a ComponentsProvider', () => {
      renderVariable(listVariable(), undefined, false);
      expect(document.querySelector('.MuiAutocomplete-root')).not.toBeNull();
      expect(document.querySelector('.ps-Select')).toBeNull();
    });

    it('falls back to the MUI TextField for text variables without a ComponentsProvider', () => {
      renderVariable(textVariable(), undefined, false);
      expect(screen.getByRole('textbox', { name: 'namespace' })).toHaveClass('MuiInputBase-input');
    });
  });

  describe('ListVariable single', () => {
    it('writes the picked option to the variable state', async () => {
      renderVariable(listVariable());
      await expectValue('eu-west');

      await openList('region');
      pick(screen.getByRole('option', { name: 'us-east' }));

      await expectValue('us-east');
      expect(screen.queryByRole('listbox')).toBeNull();
    });
  });

  describe('ListVariable multiple', () => {
    it('keeps the list open and appends the picked option', async () => {
      renderVariable(listVariable({ allowMultiple: true }), { region: ['eu-west'] });
      await expectValue(['eu-west']);

      await openList('region');
      pick(screen.getByRole('option', { name: 'us-east' }));

      await expectValue(['eu-west', 'us-east']);
      expect(screen.getByRole('listbox')).toBeInTheDocument();
    });

    it('collapses chips beyond the third into a +N marker', async () => {
      renderVariable(listVariable({ allowMultiple: true }), { region: REGIONS });

      expect(await screen.findByText('+1')).toBeInTheDocument();
      expect(document.querySelectorAll('.ps-Select__chip[data-overflow]')).toHaveLength(1);
    });

    it('shows the selected count as a mixed select-all row that the keyboard can reach', async () => {
      renderVariable(listVariable({ allowMultiple: true }), { region: ['eu-west'] });
      await expectValue(['eu-west']);
      await openList('region');

      expect(selectAll()).toHaveTextContent('1 Selected');
      expect(selectAll()).toHaveAttribute('aria-checked', 'mixed');
      expect(screen.queryByRole('checkbox')).toBeNull();

      await userEvent.keyboard('{ArrowDown}');
      await waitFor(() => expect(selectAll()).toHaveAttribute('data-highlighted'));
      await userEvent.keyboard('{Enter}');

      await expectValue(['eu-west', 'eu-central', 'us-east', 'us-west']);
    });

    it('selects only the options matching the typed text when select-all is toggled', async () => {
      renderVariable(listVariable({ allowMultiple: true }), { region: ['us-east'] });
      await expectValue(['us-east']);
      const trigger = await openList('region', 'eu');
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['1 Selected', 'eu-west', 'eu-central']);

      pick(selectAll());

      await expectValue(['us-east', 'eu-west', 'eu-central']);
      expect(trigger).toHaveValue('eu');
    });

    it('selects the All option when allowAllValue is set and no text is typed', async () => {
      renderVariable(listVariable({ allowMultiple: true, allowAllValue: true }), { region: ['eu-west'] });
      await expectValue(['eu-west']);
      await openList('region');

      pick(selectAll());

      await expectValue(DEFAULT_ALL_VALUE);
    });

    it('swaps the All option for the concrete options once one of them is picked', async () => {
      renderVariable(listVariable({ allowMultiple: true, allowAllValue: true }), { region: DEFAULT_ALL_VALUE });
      await expectValue(DEFAULT_ALL_VALUE);
      await openList('region');

      pick(await screen.findByRole('option', { name: 'us-east' }));
      await expectValue(['us-east']);

      pick(screen.getByRole('option', { name: 'All' }));
      await expectValue(DEFAULT_ALL_VALUE);
    });
  });

  describe('TextVariable', () => {
    it('commits the typed value on blur', async () => {
      renderVariable(textVariable(), { namespace: 'default' });
      const input = screen.getByRole('textbox', { name: 'namespace' });

      await userEvent.clear(input);
      await userEvent.type(input, 'monitoring');
      expect(currentValue()).toBe('default');

      await userEvent.tab();
      await expectValue('monitoring');
    });

    it('is read-only for a constant variable', async () => {
      renderVariable(textVariable(true), { namespace: 'default' });

      expect(screen.getByRole('textbox', { name: 'namespace' })).toHaveAttribute('readonly');
    });
  });
});
