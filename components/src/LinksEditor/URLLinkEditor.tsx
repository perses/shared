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

import type { ReactElement } from 'react';

import { LinkEditorForm } from './LinkEditorForm';
import { LinkStateCheckboxes } from './LinkStateCheckboxes';

/** The URL link fields the editor reads. Loose enough for a saved URLLink and for an editor draft. */
export interface URLLinkDraft {
  url?: string;
  name?: string;
  tooltip?: string;
  renderVariables?: boolean;
  targetBlank?: boolean;
  keepTime?: boolean;
  includeVariables?: boolean;
}

export interface URLLinkEditorProps<T extends URLLinkDraft> {
  link: T;
  onChange: (link: T) => void;
  onBlur?: () => void;
  urlError?: string;
  urlPlaceholder?: string;
  nameLabel?: string;
  renderVariablesLabel?: string;
  /** Values shown for the checkboxes the link leaves unset. */
  defaults?: Pick<URLLinkDraft, 'renderVariables' | 'targetBlank'>;
}

/** Every field of a URL link: LinkEditorForm wired to the link, plus the dashboard state checkboxes. */
export function URLLinkEditor<T extends URLLinkDraft>({
  link,
  onChange,
  onBlur,
  urlError,
  urlPlaceholder,
  nameLabel = 'Name',
  renderVariablesLabel = 'Render variables',
  defaults,
}: URLLinkEditorProps<T>): ReactElement {
  return (
    <LinkEditorForm
      mode="inline"
      url={{
        onBlur,
        value: link.url ?? '',
        label: 'URL',
        placeholder: urlPlaceholder,
        error: { hasError: urlError !== undefined, helperText: urlError },
        onChange: (url) => onChange({ ...link, url }),
      }}
      name={{
        onBlur,
        value: link.name ?? '',
        label: nameLabel,
        onChange: (name) => onChange({ ...link, name }),
      }}
      tooltip={{
        onBlur,
        value: link.tooltip ?? '',
        label: 'Tooltip',
        onChange: (tooltip) => onChange({ ...link, tooltip }),
      }}
      renderVariables={{
        onBlur,
        value: link.renderVariables ?? defaults?.renderVariables ?? false,
        label: renderVariablesLabel,
        onChange: (renderVariables) => onChange({ ...link, renderVariables }),
      }}
      newTabOpen={{
        onBlur,
        value: link.targetBlank ?? defaults?.targetBlank ?? false,
        label: 'Open in new tab',
        onChange: (targetBlank) => onChange({ ...link, targetBlank }),
      }}
      additionalCheckboxes={<LinkStateCheckboxes link={link} onChange={onChange} />}
    />
  );
}
