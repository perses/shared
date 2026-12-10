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

import { Fragment, isValidElement } from 'react';
import type { ReactElement, ReactNode } from 'react';

import { hasContent } from '../hasContent';

import './fieldLabel.css';

/** Check transparent groups without trying to determine what custom components render. */
export function hasFieldLabel(label: ReactNode): boolean {
  if (Array.isArray(label)) return label.some(hasFieldLabel);
  if (isValidElement<{ children?: ReactNode }>(label) && label.type === Fragment) {
    return hasFieldLabel(label.props.children);
  }
  return hasContent(label);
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
