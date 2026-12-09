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

import { Badge, Button, Tooltip } from "@mui/material";
import { useListPluginMetadata } from "@perses-dev/plugin-system";
import UpdateIcon from "mdi-material-ui/Update";
import type { ReactElement } from "react";
import { useMemo, useState } from "react";

import { useDashboard } from "../../context/useDashboard";
import type { OutdatedPlugin } from "../../utils/pluginVersioning";
import {
  buildLatestPluginVersions,
  findOutdatedPlugins,
  updatePluginVersions,
} from "../../utils/pluginVersioning";
import { UpdatePluginsDrawer } from "../UpdatePluginsDrawer";

/**
 * Toolbar button shown when at least one plugin pinned by the dashboard has a newer version installed. Opens a drawer to
 * review and select which plugins to update.
 *
 * This is not reserved to fully locked dashboards: versioning can be enforced partially (a single panel pinned from the
 * panel editor, for instance) and those pins are just as worth updating.
 */
export function UpdatePluginsButton(): ReactElement | null {
  const { dashboard, setDashboard } = useDashboard();
  const { data: pluginMetadata } = useListPluginMetadata();
  const [isDrawerOpen, setDrawerOpen] = useState(false);

  const outdatedPlugins = useMemo(
    () =>
      findOutdatedPlugins(
        dashboard,
        buildLatestPluginVersions(pluginMetadata ?? []),
      ),
    [dashboard, pluginMetadata],
  );

  const handleUpdate = (plugins: OutdatedPlugin[]): void => {
    setDashboard(updatePluginVersions(dashboard, plugins));
    setDrawerOpen(false);
  };

  // TODO REMOVE TESTING ONLY
  const testingShowAlways = outdatedPlugins.length === 0 && false;
  const testingShowAlwaysBadge = 88


  if (testingShowAlways) {
    return null;
  }

  return (
    <>
      <Tooltip
        title="Update plugins to their latest version"
        placement="bottom"
      >
        <Badge badgeContent={testingShowAlwaysBadge} color="primary">
          <Button
            onClick={() => setDrawerOpen(true)}
            startIcon={<UpdateIcon />}
            variant="outlined"
            color="secondary"
            sx={{ whiteSpace: "nowrap", minWidth: "auto" }}
          >
            Update
          </Button>
        </Badge>
      </Tooltip>
      <UpdatePluginsDrawer
        isOpen={isDrawerOpen}
        outdatedPlugins={outdatedPlugins}
        onUpdate={handleUpdate}
        onClose={() => setDrawerOpen(false)}
      />
    </>
  );
}
