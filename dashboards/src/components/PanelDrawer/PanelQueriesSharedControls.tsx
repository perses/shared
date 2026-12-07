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

import { Grid, Typography } from '@mui/material';
import { ErrorAlert, ErrorBoundary } from '@perses-dev/components';
import type { FormEditorHandle } from '@perses-dev/components';
import { PanelEditorContext, PanelPreview } from '@perses-dev/dashboards';
import type { PanelEditorValues } from '@perses-dev/plugin-system';
import {
  DataQueriesProvider,
  PanelSpecEditor,
  usePlugin,
  useSuggestedStepMs,
  useVariableValues,
} from '@perses-dev/plugin-system';
import type { AnnotationSpec, Definition, PanelDefinition, QueryDefinition, UnknownSpec } from '@perses-dev/spec';
import type { ReactElement, Ref } from 'react';
import { useCallback, useContext, useMemo, useState } from 'react';
import type { Control } from 'react-hook-form';
import { useWatch } from 'react-hook-form';

import { usePanelGroupOptions } from '../../context';
import { useAllVariableDefinitions } from '../../context/VariableProvider';
import { FixedValueVariableProvider } from '../Variables';

export interface PanelQueriesSharedControlsProps {
  control: Control<PanelEditorValues>;
  plugin: Definition<UnknownSpec>;
  panelDefinition: PanelDefinition;
  onQueriesChange: (queries: QueryDefinition[]) => void;
  onPluginSpecChange: (spec: UnknownSpec) => void;
  onAnnotationsChange: (annotations: AnnotationSpec[]) => void;
  onJSONChange: (panelDefinitionStr: string) => void;
  annotationEditorFormRef?: Ref<FormEditorHandle>;
}

// Component of PanelEditor, it will share queries results to its children with DataQueriesProvider.
// TODO: consider merging PanelEditorProvider and DataQueriesProvider into a single provider to avoid multiple nested providers.
export function PanelQueriesSharedControls({
  plugin,
  control,
  panelDefinition,
  onQueriesChange,
  onPluginSpecChange,
  onAnnotationsChange,
  onJSONChange,
  annotationEditorFormRef,
}: PanelQueriesSharedControlsProps): ReactElement {
  const { data: pluginPreview } = usePlugin('Panel', plugin.kind);
  const panelEditorContext = useContext(PanelEditorContext);
  const variableValues = useVariableValues();
  const variableDefinitionGroups = useAllVariableDefinitions();
  const panelGroups = usePanelGroupOptions();
  const watchedRepeatVariable = useWatch({ control, name: 'layoutDefinition.repeatVariable' });

  const suggestedStepMs = useSuggestedStepMs(panelEditorContext?.preview.previewPanelWidth);

  const pluginQueryOptions = useMemo(
    () =>
      typeof pluginPreview?.queryOptions === 'function'
        ? pluginPreview?.queryOptions(panelDefinition.spec.plugin.spec)
        : pluginPreview?.queryOptions,
    [panelDefinition.spec.plugin.spec, pluginPreview],
  );

  const repeatVariableValue = useMemo(() => {
    if (watchedRepeatVariable && variableValues[watchedRepeatVariable.value]) {
      return (
        variableValues[watchedRepeatVariable.value]?.options?.[0]?.value ??
        variableValues[watchedRepeatVariable.value]?.value
      );
    }
    return undefined;
  }, [variableValues, watchedRepeatVariable]);

  const [previewDefinition, setPreviewDefinition] = useState<QueryDefinition[]>(panelDefinition.spec.queries ?? []);

  const handleOnQueriesChange = useCallback(
    (queries: QueryDefinition[]) => {
      onQueriesChange(queries);

      // If the number of queries has changed, force preview definition update to remove results of deleted queries.
      if (queries.length !== previewDefinition.length) {
        setPreviewDefinition(queries);
      }
    },
    [onQueriesChange, previewDefinition.length],
  );

  const handleRunQuery = useCallback((index: number, newDef: QueryDefinition) => {
    setPreviewDefinition((prev) => {
      const newDefinitions = [...prev];
      newDefinitions[index] = newDef;
      return newDefinitions;
    });
  }, []);

  const preview =
    watchedRepeatVariable && repeatVariableValue ? (
      <FixedValueVariableProvider variableName={watchedRepeatVariable.value} value={repeatVariableValue}>
        <PanelPreview panelDefinition={panelDefinition} />
      </FixedValueVariableProvider>
    ) : (
      <PanelPreview panelDefinition={panelDefinition} />
    );

  return (
    <DataQueriesProvider definitions={previewDefinition} options={{ suggestedStepMs, ...pluginQueryOptions }}>
      <Grid item xs={12}>
        <Typography variant="h4" marginBottom={1}>
          Preview
        </Typography>
        <ErrorBoundary FallbackComponent={ErrorAlert}>{preview}</ErrorBoundary>
      </Grid>
      <Grid item xs={12}>
        <ErrorBoundary FallbackComponent={ErrorAlert}>
          <PanelSpecEditor
            control={control}
            panelDefinition={panelDefinition}
            variableDefinitionGroups={variableDefinitionGroups}
            panelGroups={panelGroups}
            onJSONChange={onJSONChange}
            onQueriesChange={handleOnQueriesChange}
            onQueryRun={handleRunQuery}
            onPluginSpecChange={onPluginSpecChange}
            onAnnotationsChange={onAnnotationsChange}
            annotationEditorFormRef={annotationEditorFormRef}
          />
        </ErrorBoundary>
      </Grid>
    </DataQueriesProvider>
  );
}
