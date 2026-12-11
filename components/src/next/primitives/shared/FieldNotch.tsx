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
 * Border for a field whose label is `notched` into the top edge. Renders `children` (the label) followed by an
 * `aria-hidden` fieldset whose legend is as wide as the label, which leaves a gap in the drawn border for it.
 *
 * The label stays the field's real label; the legend is empty and only reserves space. Because the gap is the label's
 * own width, the label should be plain text: it is clipped with an ellipsis when it is too long for the field, so
 * icons or tooltip triggers inside it could be cut off.
 *
 * @param labelRef Ref to the label element rendered inside `children`; its width sets the gap.
 * @param children The label, rendered as-is.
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

/**
 * Tracks an element's rendered width. The layout effect measures before paint to avoid a frame with no gap, and the
 * `ResizeObserver` keeps it current. A late font load needs no separate handling: the text's width changes the label's
 * box, which the observer reports. Without `ResizeObserver` (old test environments), only the first measurement runs.
 */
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
