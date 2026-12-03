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
import type { VariableDefinition } from '@perses-dev/spec';
import { DEFAULT_ALL_VALUE } from '@perses-dev/spec';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';

import { VariableProvider, useVariableDefinitionStates } from '../../context';
import { renderWithContext } from '../../test';
import { Variable } from './Variable';

const REGIONS = ['eu-west', 'eu-central', 'us-east', 'us-west'];

function listVariable(spec: Partial<VariableDefinition['spec']> = {}): VariableDefinition {
  return {
    kind: 'ListVariable',
    spec: {
      name: 'region',
      plugin: { kind: 'StaticListVariable', spec: { values: REGIONS } },
      ...spec,
    },
  } as VariableDefinition;
}

/** Shows the raw stored value, before the plugin context expands the All value into every option. */
function textVariable(constant = false): VariableDefinition {
  return { kind: 'TextVariable', spec: { name: 'namespace', value: 'default', constant } };
}

function CurrentValue({ name }: { name: string }): ReactElement {
  const value = useVariableDefinitionStates([name])[name]?.value;
  return <output data-testid="value">{JSON.stringify(value ?? null)}</output>;
}

function renderVariable(definition: VariableDefinition, initialValues?: Record<string, string | string[]>): void {
  const name = definition.spec.name;
  renderWithContext(
    <TimeRangeProviderBasic initialTimeRange={{ pastDuration: '30m' }}>
      <VariableProvider initialVariableDefinitions={[definition]} initialVariableValues={initialValues}>
        <Variable name={name} />
        <CurrentValue name={name} />
      </VariableProvider>
    </TimeRangeProviderBasic>,
  );
}

const currentValue = (): unknown => JSON.parse(screen.getByTestId('value').textContent ?? 'null');
const expectValue = (expected: unknown): Promise<void> => waitFor(() => expect(currentValue()).toEqual(expected));
const selectAll = (): HTMLElement => screen.getByRole('checkbox', { name: 'Select all' });

/** Opens the list by clicking, or by typing `typed`, and waits until the options are rendered. */
async function openList(name: string, typed?: string): Promise<HTMLElement> {
  const trigger = screen.getByRole('combobox', { name });
  await (typed ? userEvent.type(trigger, typed) : userEvent.click(trigger));
  await screen.findAllByRole('option');
  return trigger;
}

/**
 * In jsdom, `userEvent.click` inside the open Combobox popup runs the handler twice (pick, then un-pick), so
 * popup controls are clicked with a plain DOM click instead.
 */
const pick = (element: HTMLElement): boolean => fireEvent.click(element);

describe('Variable', () => {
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

    it('shows the global selected count and an indeterminate select-all checkbox', async () => {
      renderVariable(listVariable({ allowMultiple: true }), { region: ['eu-west'] });
      await expectValue(['eu-west']);
      await openList('region');

      expect(screen.getByText('Selected', { exact: false })).toHaveTextContent('1 Selected');
      expect(selectAll()).toHaveAttribute('aria-checked', 'mixed');
    });

    it('selects only the options matching the typed text when select-all is toggled', async () => {
      renderVariable(listVariable({ allowMultiple: true }), { region: ['us-east'] });
      await expectValue(['us-east']);
      const trigger = await openList('region', 'eu');
      expect(screen.getAllByRole('option')).toHaveLength(2);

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
