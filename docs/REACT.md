# Use the charts in React

The charts are plain JavaScript that draws into an element, so React only has to give them one. [`react/VaultChart.tsx`](../react/VaultChart.tsx) does that.

## 1. Copy what you need

Copy these into your app, for example into `src/vault/`, and keep the folders as they are:

```
lib/                                         the drawing tools
vendor/                                      D3
react/VaultChart.tsx                         the React component
seasons/2025/charts/01-event-beeswarm.js     only the charts you use
```

In a TypeScript project, add `"allowJs": true` under `compilerOptions` in the tsconfig that covers `src` (`tsconfig.app.json` in a Vite app).

## 2. Give a chart your rows

`meta.shape` in the chart file says which rows it wants. Make them from your own data and pass them in.

```tsx
import { useMemo } from 'react'
import { VaultChart } from './vault/react/VaultChart'
import * as beeswarm from './vault/seasons/2025/charts/01-event-beeswarm.js'

type Team = { number: number; name: string; averagePoints: number }

export function EventStrength({ teams }: { teams: Team[] }) {
  // useMemo, so the chart is only drawn again when the teams really change
  const rows = useMemo(() => teams
    .map((t) => ({ team: t.number, name: t.name, value: t.averagePoints }))
    .sort((a, b) => b.value - a.value), [teams])
  return <VaultChart chart={beeswarm} rows={rows} title="Who stands out?" />
}
```

Put the rows in the same order as the chart's own `prepare()` does (here: best first). The sentence above the chart often compares the first row with the second.

Charts that draw the field or read the rules also need the season: `import season from './vault/seasons/2025/season.json'`, then `<VaultChart ... season={season} />`.

## Good to know

- Dark mode follows the system. To force it, put `data-theme="dark"` or `data-theme="light"` on the `<html>` element.
- A chart redraws itself when its box changes width, so put it in a normal grid or flex layout.
- To use one chart on a page without React, see [MAKE-A-CHART.md](MAKE-A-CHART.md).
