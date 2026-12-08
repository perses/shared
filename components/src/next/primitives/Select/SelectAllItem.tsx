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

import { Combobox } from '@base-ui/react/combobox';
import { Select as BaseSelect } from '@base-ui/react/select';
import type { ReactElement, Ref } from 'react';

import { CheckIcon, Icon, MinusIcon } from '../Icon';
import { SELECT_ALL_VALUE, selectAllLabel, selectAllState } from './selectAll';
import type { SelectAllConfig } from './selectAll';
import type { SelectValue } from './SelectItem';

const checkIcon = <CheckIcon />;
const minusIcon = <MinusIcon />;
const ARIA_CHECKED = { all: true, some: 'mixed', none: false } as const;

interface SelectAllItemProps {
  engine: 'basic' | 'search';
  config: SelectAllConfig;
  selected: readonly SelectValue[];
  /** The enabled options shown; a press toggles them. */
  filtered: readonly SelectValue[];
  /** A search narrows the list. */
  matching: boolean;
  /** Virtualized list only. */
  virtual?: { index: number; setSize: number };
  rowRef?: Ref<HTMLDivElement>;
}

/** An option that toggles every shown option; never part of the value. */
export function SelectAllItem({
  engine,
  config,
  selected,
  filtered,
  matching,
  virtual,
  rowRef,
}: SelectAllItemProps): ReactElement | null {
  if (filtered.length === 0) return null;
  const state = selectAllState(selected, filtered);
  const label = selectAllLabel(config, matching);
  const indicator = (
    <Icon className="ps-SelectItem__indicator" data-state={state}>
      {state === 'some' ? minusIcon : checkIcon}
    </Icon>
  );
  // Base UI derives `aria-selected` from `value`, which never holds the row.
  const shared = {
    ref: rowRef,
    value: SELECT_ALL_VALUE,
    className: 'ps-SelectItem ps-SelectItem--select-all',
    'aria-checked': ARIA_CHECKED[state],
    'aria-selected': state === 'all',
    'data-select-all': '',
    'data-state': state,
  } as const;
  if (engine === 'search') {
    return (
      <Combobox.Item
        {...shared}
        index={virtual?.index}
        aria-posinset={virtual && virtual.index + 1}
        aria-setsize={virtual?.setSize}
      >
        <span className="ps-SelectItem__text">{label}</span>
        {indicator}
      </Combobox.Item>
    );
  }
  // An empty label keeps the row out of typeahead.
  return (
    <BaseSelect.Item {...shared} label="">
      <BaseSelect.ItemText className="ps-SelectItem__text">{label}</BaseSelect.ItemText>
      {indicator}
    </BaseSelect.Item>
  );
}
