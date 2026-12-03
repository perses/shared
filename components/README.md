# Perses Components Package

This [package](https://www.npmjs.com/package/@perses-dev/components) includes individual components used in the Perses app and plugins. These components are broken up in a way that allows embedding in separate applications outside of Perses. For more info about corresponding packages see the [general UI README here](https://github.com/perses/perses/blob/main/ui/README.md) and markdown files in each component folder.

## Usage

To import components from the components package use the syntax below:

```typescript
import { ContentWithLegend } from "@perses-dev/components";
```

### Time range selector

`TimeRangeSelector` opens editable start/end fields and the last five distinct custom searches on the left,
with searchable quick selections on the right and the timezone at the bottom. Recent searches last for the
lifetime of the mounted selector. Set `showCustomTimeRange={false}` to show shortcuts only.

Focusing either field replaces the quick selections with a date-only calendar. Picking a date sets the start
to `00:00:00` or the end to `23:59:59` in the selected timezone, including daylight-saving transitions.
Times can still be edited directly in the fields before applying. Invalid or reversed ranges cannot be applied.

Use **Add quick selection** to save a positive relative duration (for example `30m`, `6h`, or `2d`).
Saved selections use the browser's localStorage key `perses.timeRangeSelector.quickSelections` and remain
available across reloads. Use the delete icon next to a saved selection to remove it from localStorage;
built-in shortcuts cannot be deleted. Storage failures are displayed without disabling the built-in shortcuts.
Timezone editing requires `onTimeZoneChange`; otherwise the current timezone is displayed read-only.
