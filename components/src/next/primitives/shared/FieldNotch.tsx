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

import { Fragment, isValidElement, useLayoutEffect, useState } from 'react';
import type { ReactElement, ReactNode, RefObject } from 'react';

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
export function FieldNotch({
  labelRef,
  children,
}: {
  labelRef: RefObject<HTMLElement | null>;
  children: ReactNode;
}): ReactElement {
  const width = useElementWidth(labelRef);
  return (
    <>
      {children}
      <fieldset aria-hidden className="ps-FieldNotch">
        <legend className="ps-FieldNotch__legend" style={{ width }} />
      </fieldset>
    </>
  );
}

function useElementWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const update = (): void => setWidth(element.getBoundingClientRect().width);
    update();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return (): void => observer.disconnect();
  }, [ref]);
  return width;
}
