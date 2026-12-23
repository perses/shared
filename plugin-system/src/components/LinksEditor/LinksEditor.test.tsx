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

import { zodResolver } from '@hookform/resolvers/zod';
import type { Link } from '@perses-dev/spec';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { useForm } from 'react-hook-form';

import type { PanelEditorValues } from '../../model';
import { panelEditorSchema } from '../../schema';
import { renderWithContext } from '../../test';
import { LinksEditor } from './LinksEditor';

describe('LinksEditor', () => {
  test('does not offer dashboards by tag links', () => {
    renderWithContext(<SchemaEditor defaultLink={{ name: 'Docs', url: 'https://perses.dev' }} onSubmit={vi.fn()} />);

    expect(screen.queryByRole('combobox', { name: 'Kind' })).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'URL' })).toBeInTheDocument();
  });

  test('saves an existing tag link as a URL link when a URL is entered', async () => {
    const onSubmit = vi.fn();
    const sharedFields = {
      name: 'Related dashboards',
      tooltip: 'Related docs',
      keepTime: true,
      placement: 'data',
    } as const;
    renderWithContext(<SchemaEditor defaultLink={{ ...sharedFields, tags: ['ops'] }} onSubmit={onSubmit} />);

    const url = 'https://perses.dev';
    vi.useFakeTimers();
    try {
      fireEvent.change(screen.getByRole('textbox', { name: 'URL' }), { target: { value: url } });
      await act(async () => {
        await vi.runOnlyPendingTimersAsync();
      });
    } finally {
      vi.useRealTimers();
    }

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0]?.[0].panelDefinition.spec.links).toEqual([{ ...sharedFields, url }]);
  });

  test('saves a data placement and omits it again when switching back to the header menu', async () => {
    const onSubmit = vi.fn();
    const urlLink: Link = { name: 'Details', url: 'https://perses.dev' };
    renderWithContext(<SchemaEditor defaultLink={urlLink} onSubmit={onSubmit} />);

    await userEvent.click(screen.getByRole('combobox', { name: 'Show link in' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Panel data' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0]?.[0].panelDefinition.spec.links).toEqual([{ ...urlLink, placement: 'data' }]);

    await userEvent.click(screen.getByRole('combobox', { name: 'Show link in' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Panel header menu' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
    expect(onSubmit.mock.calls[1]?.[0].panelDefinition.spec.links).toEqual([urlLink]);
  });
});

function SchemaEditor({
  defaultLink,
  onSubmit,
}: {
  defaultLink: Link;
  onSubmit: (values: PanelEditorValues) => void;
}): ReactElement {
  const form = useForm<PanelEditorValues>({
    resolver: zodResolver(panelEditorSchema),
    defaultValues: {
      groupId: 0,
      panelDefinition: {
        kind: 'Panel',
        spec: {
          plugin: { kind: 'TimeSeriesChart', spec: {} },
          links: [defaultLink],
        },
      },
    },
  });
  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      <LinksEditor control={form.control} />
      <button type="submit">Save</button>
    </form>
  );
}
