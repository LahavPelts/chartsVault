import { useEffect, useRef } from 'react'
import '../lib/vault.css'

type Row = Record<string, unknown>
type Season = Record<string, unknown>

/** Any chart file from seasons/<year>/charts, imported with: import * as chart from '...' */
export type ChartModule = {
  meta: { title: string; question: string; read: string }
  draw: (el: HTMLElement, rows: any[], options: { season?: Season }) => void
  takeaway?: (rows: any[], season?: Season) => string
}

type Props = { chart: ChartModule; rows: Row[]; season?: Season; title?: string }

/** Draws a chart from the vault with your own rows, and draws it again when the rows or the width change. */
export function VaultChart({ chart, rows, season, title = chart.meta.title }: Props) {
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = box.current
    if (!el || !rows.length) return
    let width = 0
    const draw = () => {
      if (el.clientWidth && el.clientWidth !== width) {
        width = el.clientWidth
        chart.draw(el, rows, { season })
      }
    }
    draw()
    const watch = new ResizeObserver(draw)
    watch.observe(el)
    return () => { watch.disconnect(); el.replaceChildren() }
  }, [chart, rows, season])

  if (!rows.length) return <p>No data yet.</p>
  return (
    <figure style={{ margin: 0 }}>
      <figcaption><strong>{title}</strong>{chart.takeaway && <p>{chart.takeaway(rows, season)}</p>}</figcaption>
      <div ref={box} />
    </figure>
  )
}
