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

import { TimeRangeProviderBasic, useVariableValues } from '@perses-dev/plugin-system';
import type { ListVariableDefinition, VariableDefinition } from '@perses-dev/spec';
import { DEFAULT_ALL_VALUE } from '@perses-dev/spec';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';

import { VariableProvider, useVariableDefinitionActions, useVariableDefinitionStates } from '../../context';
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

/** The value given to consumers, with the All value expanded into every option. */
function ExpandedValue({ name }: { name: string }): ReactElement {
  const value = useVariableValues([name])[name]?.value;
  return <output data-testid="expanded">{JSON.stringify(value ?? null)}</output>;
}

const expandedValue = (): unknown => JSON.parse(screen.getByTestId('expanded').textContent ?? 'null');
const currentValue = (): unknown => JSON.parse(screen.getByTestId('value').textContent ?? 'null');
const expectValue = (expected: unknown): Promise<void> => waitFor(() => expect(currentValue()).toEqual(expected));
const selectAll = (): HTMLElement => screen.getByRole('option', { name: /^Select all/ });
const optionNames = (): Array<string | null> =>
  screen
    .getAllByRole('option')
    .filter((option) => !option.hasAttribute('data-select-all'))
    .map((option) => option.textContent);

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

    it.each([true, false])('names an unsupported kind (ComponentsProvider mounted: %s)', (nextComponents) => {
      const definition = { kind: 'UnknownVariable', spec: { name: 'mystery' } } as unknown as VariableDefinition;
      renderVariable(definition, undefined, nextComponents);
      expect(screen.getByText('Unsupported Variable Kind: UnknownVariable')).toBeInTheDocument();
    });
  });

  describe('ListVariable single', () => {
    it('marks the field busy while the options load', async () => {
      renderVariable(listVariable());
      const trigger = screen.getByRole('combobox', { name: 'region' });
      await waitFor(() => expect(trigger).toHaveAttribute('aria-busy', 'true'));

      await expectValue('eu-west');
      await waitFor(() => expect(trigger).not.toHaveAttribute('aria-busy', 'true'));
    });

    it('falls back to the first option when the stored value is not one of the options', async () => {
      renderVariable(listVariable(), { region: 'ap-south' });

      await expectValue('eu-west');
      expect(screen.getByRole('combobox', { name: 'region' })).toHaveValue('eu-west');
    });

    it('orders the options with the configured sort and defaults to the first sorted one', async () => {
      renderVariable(listVariable({ sort: 'alphabetical-asc' }));
      await expectValue('eu-central');

      await openList('region');

      await waitFor(() => expect(optionNames()).toEqual(['eu-central', 'eu-west', 'us-east', 'us-west']));
    });

    it('stores the All value when it is picked and allowAllValue is set', async () => {
      renderVariable(listVariable({ allowAllValue: true }));
      await expectValue('eu-west');

      await openList('region');
      await waitFor(() => expect(optionNames()).toEqual(['All', ...REGIONS]));
      pick(screen.getByRole('option', { name: 'All' }));

      await expectValue(DEFAULT_ALL_VALUE);
    });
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

    it('names the select-all row by its action and shows the selected count as a mixed row the keyboard can reach', async () => {
      renderVariable(listVariable({ allowMultiple: true }), { region: ['eu-west'] });
      await expectValue(['eu-west']);
      await openList('region');

      expect(selectAll()).toHaveAccessibleName('Select all, 1 selected');
      expect(selectAll().querySelector('[aria-hidden="true"]')).toHaveTextContent('1 Selected');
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
      expect(selectAll()).toHaveAccessibleName('Select all matching, 1 selected');
      expect(optionNames()).toEqual(['eu-west', 'eu-central']);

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

    it('adds the matching options, not the All value, when select-all is toggled while the search matches "All"', async () => {
      renderVariable(listVariable({ allowMultiple: true, allowAllValue: true }), { region: ['us-east'] });
      await expectValue(['us-east']);
      await openList('region', 'a');
      await waitFor(() => expect(optionNames()).toEqual(['All', 'eu-central', 'us-east']));

      pick(selectAll());

      await expectValue(['us-east', 'eu-central']);
    });

    it('stores the All value when the All option itself is picked while searching', async () => {
      renderVariable(listVariable({ allowMultiple: true, allowAllValue: true }), { region: ['us-east'] });
      await expectValue(['us-east']);
      await openList('region', 'all');
      await waitFor(() => expect(optionNames()).toEqual(['All']));

      pick(screen.getByRole('option', { name: 'All' }));

      await expectValue(DEFAULT_ALL_VALUE);
    });

    it('still expands the All value into every option after the variable definitions are set again', async () => {
      const definition = listVariable({ allowMultiple: true, allowAllValue: true });
      function ApplyDefinitions(): ReactElement {
        const { setVariableDefinitions } = useVariableDefinitionActions();
        return <button onClick={() => setVariableDefinitions([{ ...definition }])}>apply</button>;
      }
      renderWithContext(
        <TimeRangeProviderBasic initialTimeRange={{ pastDuration: '30m' }}>
          <VariableProvider
            initialVariableDefinitions={[definition]}
            initialVariableValues={{ region: DEFAULT_ALL_VALUE }}
          >
            <Variable name="region" />
            <ExpandedValue name="region" />
            <ApplyDefinitions />
          </VariableProvider>
        </TimeRangeProviderBasic>,
      );
      await waitFor(() => expect(expandedValue()).toEqual(REGIONS));

      await userEvent.click(screen.getByRole('button', { name: 'apply' }));

      await waitFor(() => expect(expandedValue()).toEqual(REGIONS));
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
