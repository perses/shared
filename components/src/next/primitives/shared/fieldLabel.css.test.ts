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

import { readFileSync } from 'fs';
import { resolve } from 'path';

const source = readFileSync(resolve(__dirname, './fieldLabel.css'), 'utf-8');
const declarations = source.replace(/\/\*[\s\S]*?\*\//g, '');

describe('fieldLabel.css', () => {
  it('declares its rules inside the components layer', () => {
    expect(source).toContain("@import '@perses-dev/design-tokens/css/layers';");
    expect(source).toContain('@layer perses.components {');
  });

  it('cuts the label gap with the notch instead of painting a background behind the label', () => {
    expect(declarations).not.toMatch(/background/);
    expect(declarations).toMatch(/border-color: transparent/);
    expect(declarations).toMatch(
      /\.ps-FieldNotch\) \{[^}]*border: var\(--ps-field-border-width\) solid var\(--ps-field-border-color\)/,
    );
    expect(declarations).toMatch(/\.ps-FieldNotch__legend\) \{[^}]*visibility: hidden/);
  });

  it('clips long notched labels with an ellipsis', () => {
    const label = declarations.slice(declarations.indexOf("[data-label-placement='notched']) .ps-TextField__label"));
    expect(label).toMatch(/max-width: calc\(100% - 2 \* var\(--perses-spacing-sm\)\)/);
    expect(label).toMatch(/text-overflow: ellipsis/);
  });

  it('anchors the notched label to the resting border width, so it does not move when the border thickens', () => {
    const label = declarations.slice(declarations.indexOf("[data-label-placement='notched']) .ps-TextField__label"));
    expect(label).toMatch(/inset-block-start: calc\(-1 \* var\(--perses-border-width-sm\) \/ 2\)/);
    expect(label).not.toMatch(/inset-block-start: var\(--ps-field-border-center\)/);
  });

  it('uses only tokens and logical properties, so it follows the writing direction', () => {
    expect(declarations).not.toMatch(/\d+px|#[0-9a-f]{3,8}\b/i);
    expect(declarations).not.toMatch(/(^|[\s;{])(left|right|top|bottom|padding-top|margin-left|margin-right):/m);
  });

  it('hides the wrapper border behind the notch when colours are forced', () => {
    expect(source.slice(source.indexOf('@media (forced-colors: active)'))).toMatch(/border-color: Canvas/);
  });

  it('makes room for the hanging half of the label at small sizes', () => {
    expect(declarations).toMatch(
      /:is\(\[data-size='xs'\], \[data-size='sm'\]\)\) \.ps-Select__wrapper \{[^}]*padding-block-start: calc\(var\(--ps-field-label-height\) \/ 2\)/,
    );
  });

  it('lays the label and control out as a two-column grid aligned on the first text baseline', () => {
    expect(declarations).toMatch(
      /\[data-label-placement='inline'\] \{[^}]*display: inline-grid;[^}]*grid-template-columns: fit-content\(min\(\d+%, max\(0rem, 100% - [^;]+\)\)\) minmax\(0, 1fr\);[^}]*align-items: first baseline/,
    );
    expect(declarations).toMatch(/\[data-full-width\] \{[^}]*display: grid/);
  });

  it('keeps the label in the first column and stacks everything else in the second', () => {
    expect(declarations).toMatch(/> \.ps-Select__label \{[^}]*grid-column: 1;[^}]*overflow-wrap: anywhere/);
    expect(declarations).toMatch(/> :not\(\.ps-Select__label\) \{[^}]*grid-column: 2/);
  });

  it('gives an empty Select value a text baseline for the label to line up with', () => {
    expect(declarations).toMatch(/\.ps-Select__value:empty\)::before \{[^}]*content: '\\200b'/);
  });
});
