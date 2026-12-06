import type { Block } from '@/data/blocks'
import { RankedBars, type Row } from './charts/RankedBars'
import { Figure } from './charts/Figure'
import { summarize, type BlockStats } from './engine'
import { duration, percent } from './format'
import type { Stats } from './useStats'

interface Group {
  key: string
  label: string
  items: BlockStats[]
}

function groupsBy(stats: Stats, scoped: BlockStats[]): Group[] {
  const lists = stats.lists
  if (!lists) return []
  const groups: Group[] = lists.categories.map((category) => ({
    key: category.id,
    label: category.name,
    items: scoped.filter(({ block }) => block.category_ids.includes(category.id)),
  }))
  groups.push({
    key: 'none',
    label: 'No category',
    items: scoped.filter(({ block }) => block.category_ids.length === 0),
  })
  return groups.filter((group) => group.items.length > 0)
}

/** Amounts logged for blocks with a goal in a unit, between two days */
function amountsFor(block: Block, stats: Stats) {
  return stats.progress
    .filter(
      (row) =>
        row.block_id === block.id &&
        row.logged_on >= stats.range.first &&
        row.logged_on <= stats.range.last,
    )
    .reduce((sum, row) => sum + row.amount, 0)
}

export function BlocksTab({ stats, scoped }: { stats: Stats; scoped: BlockStats[] }) {
  const { range } = stats
  const groups = groupsBy(stats, scoped).map((group) => {
    const totals = group.items
      .filter(({ shape }) => shape !== 'loose')
      .map((item) => summarize(item.occasions, range.first, range.last))
    const done = totals.reduce((sum, item) => sum + item.done, 0)
    const due = done + totals.reduce((sum, item) => sum + item.missed + item.skipped, 0)
    const minutes = totals.reduce((sum, item) => sum + item.minutes, 0)
    return { ...group, done, due, minutes, rate: due ? done / due : null }
  })

  const rateRows: Row[] = [...groups]
    .sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1))
    .map((group) => ({
      key: group.key,
      label: group.label,
      value: group.rate,
      text: group.rate === null ? '–' : percent(group.rate),
      detail: `${group.done} of ${group.due} done`,
    }))
  const longest = Math.max(1, ...groups.map((group) => group.minutes))
  const timeRows: Row[] = [...groups]
    .filter((group) => group.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes)
    .map((group) => ({
      key: group.key,
      label: group.label,
      value: group.minutes / longest,
      text: duration(group.minutes),
    }))

  const goals = scoped
    .filter(({ block }) => block.completion_kind === 'goal' && block.goal_unit)
    .map(({ block }) => ({ block, total: amountsFor(block, stats) }))
    .filter(({ total }) => total > 0)

  if (groups.length === 0) {
    return <p className="text-muted-foreground">No blocks to show for these filters.</p>
  }

  return (
    <div className="flex flex-col gap-4">
      <Figure
        title="By category"
        note="Done out of what was due. A block in several categories counts in each"
        refreshing={stats.refreshing}
        chart={<RankedBars rows={rateRows} label="Completion rate by category" />}
        columns={['Category', 'Done', 'Due', 'Rate']}
        rows={groups.map((group) => [
          group.label,
          String(group.done),
          String(group.due),
          group.rate === null ? '–' : percent(group.rate),
        ])}
      />
      {timeRows.length > 0 && (
        <Figure
          title="Time spent"
          note="On finished blocks with times, by category"
          refreshing={stats.refreshing}
          chart={<RankedBars rows={timeRows} label="Time spent by category" />}
          columns={['Category', 'Time']}
          rows={timeRows.map((row) => [row.label, row.text])}
        />
      )}
      {goals.length > 0 && (
        <Figure
          title="Amounts"
          note="Logged toward goals with a unit"
          refreshing={stats.refreshing}
          chart={
            <ul aria-label="Amounts logged" className="flex flex-col gap-1.5 text-sm">
              {goals.map(({ block, total }) => (
                <li key={block.id} className="flex justify-between gap-3">
                  <span className="min-w-0 truncate">{block.title}</span>
                  <span className="shrink-0 font-medium">
                    {Math.round(total * 100) / 100} {block.goal_unit}
                  </span>
                </li>
              ))}
            </ul>
          }
          columns={['Block', 'Amount']}
          rows={goals.map(({ block, total }) => [
            block.title,
            `${Math.round(total * 100) / 100} ${block.goal_unit}`,
          ])}
        />
      )}
    </div>
  )
}
