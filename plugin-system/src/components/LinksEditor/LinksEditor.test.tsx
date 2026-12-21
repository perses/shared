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
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import type { PanelEditorValues } from '../../model';
import { panelEditorSchema } from '../../schema';
import { renderWithContext } from '../../test';
import { LinksEditor } from './LinksEditor';

const tagLink: Link = { name: 'Related', tags: ['ops'], targetBlank: true };

function Editor({ onLinks }: { onLinks: (links: Link[] | undefined) => void }): ReactElement {
  const form = useForm<PanelEditorValues>({
    defaultValues: {
      groupId: 0,
      panelDefinition: {
        kind: 'Panel',
        spec: {
          plugin: { kind: 'TimeSeriesChart', spec: {} },
          links: [tagLink],
        },
      },
    },
  });
  const links = useWatch({ control: form.control, name: 'panelDefinition.spec.links' });
  onLinks(links);
  return <LinksEditor control={form.control} />;
}

describe('LinksEditor', () => {
  test('edits a tag link without adding a url', async () => {
    let links: Link[] | undefined;
    renderWithContext(<Editor onLinks={(next) => (links = next)} />);

    expect(screen.queryByRole('textbox', { name: 'URL' })).not.toBeInTheDocument();
    const name = screen.getByRole('textbox', { name: 'Name' });
    userEvent.clear(name);
    userEvent.type(name, 'Services');

    expect(links?.[0]).toEqual({ name: 'Services', tags: ['ops'], targetBlank: true });
  });

  test('shows the schema error when a tag link has no name', async () => {
    const onSubmit = vi.fn();
    renderWithContext(<SchemaEditor defaultLink={tagLink} onSubmit={onSubmit} />);

    const name = screen.getByRole('textbox', { name: 'Name' });
    userEvent.clear(name);
    userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('a tag link must set a name')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('saves a URL and drops the tags when switching away from a tag link', async () => {
    const onSubmit = vi.fn();
    renderWithContext(<SchemaEditor defaultLink={tagLink} onSubmit={onSubmit} />);

    await userEvent.click(screen.getByRole('combobox', { name: 'Kind' }));
    await userEvent.click(await screen.findByRole('option', { name: 'URL' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'URL' }), 'https://perses.dev');

    // The URL field debounces onChange, so Save sees the typed value only after that delay.
    await waitFor(
      async () => {
        await userEvent.click(screen.getByRole('button', { name: 'Save' }));
        expect(onSubmit).toHaveBeenCalled();
      },
      { timeout: 2000 },
    );
    expect(onSubmit.mock.calls[0]?.[0].panelDefinition.spec.links).toEqual([
      { name: 'Related', url: 'https://perses.dev', targetBlank: true, renderVariables: false },
    ]);
  });

  test('saves a valid tag link through the panel schema', async () => {
    const onSubmit = vi.fn();
    renderWithContext(<SchemaEditor defaultLink={tagLink} onSubmit={onSubmit} />);

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0]?.[0].panelDefinition.spec.links).toEqual([
      { name: 'Related', tags: ['ops'], targetBlank: true },
    ]);
  });

  test('requires a tag before saving a tag link', async () => {
    const onSubmit = vi.fn();
    renderWithContext(<SchemaEditor defaultLink={{ name: 'Docs', url: 'https://perses.dev' }} onSubmit={onSubmit} />);

    userEvent.click(screen.getByRole('combobox', { name: 'Kind' }));
    userEvent.click(await screen.findByRole('option', { name: 'Dashboards by tag' }));
    userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('At least one tag is required')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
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
