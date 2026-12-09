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

import type { ReactElement, ReactNode } from 'react';

import { hasContent } from '../hasContent';
import type { FieldLabelPlacement } from '../types';

import './fieldNotch.css';

export function resolveLabelPlacement(label: ReactNode, placement: FieldLabelPlacement): FieldLabelPlacement {
  return hasContent(label) ? placement : 'top';
}

/**
 * Border for a field whose label sits `inside` the top edge.
 */
export function FieldNotch({ label }: { label: ReactNode }): ReactElement {
  return (
    <fieldset aria-hidden className="ps-FieldNotch">
      <legend className="ps-FieldNotch__legend">{label}</legend>
    </fieldset>
  );
}
