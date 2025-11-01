import { DataTable } from '@/components/data-table'
import { ScoreBadge } from '@/components/score-badge'
import type { SkillProgress } from '@/lib/data/progress'
import { formatDate } from '@/lib/format'
import { kindLabels } from '@/lib/scenarios'

const columns = [
  { label: 'Skill' },
  { label: 'Kind', className: 'w-28' },
  { label: 'Attempts', className: 'w-24 text-right' },
  { label: 'Average', className: 'w-40' },
  { label: 'Latest', className: 'w-40' },
  { label: 'Last practised', className: 'w-36 text-right' },
]

export function SkillTable({ skills }: { skills: SkillProgress[] }) {
  return (
    <DataTable columns={columns} label="Progress by skill">
      {skills.map((skill) => (
        <tr key={`${skill.kind}-${skill.skill}`}>
          <td className="text-fg">{skill.skill}</td>
          <td className="text-muted">{kindLabels[skill.kind]}</td>
          <td className="text-right font-mono tabular-nums">{skill.attempts}</td>
          <td>{skill.average_score === null ? '—' : <ScoreBadge score={skill.average_score} />}</td>
          <td>{skill.last_score === null ? '—' : <ScoreBadge score={skill.last_score} />}</td>
          <td className="text-muted text-right font-mono tabular-nums">
            {skill.last_attempted_at && (
              <time dateTime={skill.last_attempted_at}>{formatDate(skill.last_attempted_at)}</time>
            )}
          </td>
        </tr>
      ))}
    </DataTable>
  )
}
