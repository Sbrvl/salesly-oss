import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { pickRound, type Candidate, type PastAttempt } from './recommend'
import { productAreas, type ProductArea } from './scenarios'

// Runs public.pick_round_scenarios and pickRound on the same library, profile and history, and
// expects the same round. Needs a database with the migrations applied; `make test-db` and CI
// pass its admin URL. Every case runs in a transaction that is rolled back.
const url = process.env.PARITY_DATABASE_URL

type Case = {
  name: string
  area: ProductArea
  role: string
  seed: number
  size: number
  /** Graded (or, with a null score, pending) attempts on the nth active scenario of the area. */
  attempts: { n: number; score: number | null; daysAgo: number }[]
  /** Archive all but this many active scenarios of the area first, to force the fallback. */
  keepInArea?: number
}

const cases: Case[] = [
  {
    name: 'an AE with no history',
    area: 'ai',
    role: 'Account executive',
    seed: 7,
    size: 3,
    attempts: [],
  },
  {
    name: 'a long round for an AE',
    area: 'saas',
    role: 'account executive',
    seed: 99,
    size: 8,
    attempts: [],
  },
  {
    name: 'an SDR who stepped up, with a weakest skill and a recent attempt',
    area: 'data',
    role: 'SDR/BDR',
    seed: 123_456_789,
    size: 5,
    attempts: [
      { n: 1, score: 85, daysAgo: 30 },
      { n: 2, score: 90, daysAgo: 29 },
      { n: 3, score: 20, daysAgo: 28 },
      { n: 4, score: 75, daysAgo: 27 },
      { n: 5, score: null, daysAgo: 2 },
    ],
  },
  {
    name: 'a sales engineer with the largest seed',
    area: 'security',
    role: 'sales ENGINEER',
    seed: 9_007_199_254_740_991,
    size: 3,
    attempts: [{ n: 2, score: 35, daysAgo: 3 }],
  },
  {
    name: 'a founder who struggled',
    area: 'cloud',
    role: 'Founder',
    seed: 42,
    size: 8,
    attempts: [
      { n: 1, score: 30, daysAgo: 10 },
      { n: 2, score: 10, daysAgo: 9 },
      { n: 3, score: 39, daysAgo: 8 },
    ],
  },
  {
    // Past the 200 attempts Up next once read: level and weakest skill come from all of them.
    name: 'a heavy user with 250 graded attempts',
    area: 'ai',
    role: 'SDR/BDR',
    seed: 31_337,
    size: 5,
    attempts: Array.from({ length: 250 }, (_, i) => ({
      n: (i % 10) + 1,
      score: i < 200 ? 90 : 15 + (i % 3),
      daysAgo: 300 - i,
    })),
  },
  {
    name: 'a free-text role in an area with too few scenarios',
    area: 'devtools',
    role: 'Head of partnerships',
    seed: 2026,
    size: 5,
    attempts: [],
    keepInArea: 2,
  },
]

const uid = '00000000-0000-4000-8000-00000000beef'
const literal = (value: string) => `'${value.replace(/'/g, "''")}'`

function sqlFor(c: Case): string {
  const spec = c.attempts.length
    ? c.attempts
        .map((a, i) => `(${i}, ${a.n}, ${a.score ?? 'null'}::smallint, ${a.daysAgo})`)
        .join(', ')
    : '(0, 0, null::smallint, 0)'
  return `
begin;
${
  c.keepInArea === undefined
    ? ''
    : `update public.scenarios set archived_at = now() where archived_at is null and product_area = ${literal(c.area)}
  and id not in (select id from public.scenarios where archived_at is null and product_area = ${literal(c.area)} order by slug limit ${c.keepInArea});`
}
insert into auth.users (id, aud, role, email) values ('${uid}', 'authenticated', 'authenticated', 'parity@example.test');
update public.profiles set product_area = ${literal(c.area)}, role_title = ${literal(c.role)},
  product_name = 'Northwind Vector DB', product_summary = 'A vector database for retrieval search'
where id = '${uid}';
with s as (
  select id, prompt, row_number() over (order by slug) as n
  from public.scenarios where archived_at is null and product_area = ${literal(c.area)}
), spec (ord, n, score, days) as (values ${spec}),
inserted as (
  insert into public.attempts (user_id, scenario_id, mode, prompt, answer, status, created_at)
  -- The answer carries the spec row, so each evaluation finds its own attempt.
  select '${uid}', s.id, 'text', s.prompt, 'A practice answer for parity, number ' || spec.ord,
    (case when spec.score is null then 'pending' else 'evaluated' end)::public.attempt_status,
    now() - make_interval(days => spec.days)
  from spec join s using (n)
  returning id, answer
)
insert into public.evaluations
  (attempt_id, score, criteria, red_flags, follow_ups, summary, model, prompt_version, rubric_version)
select inserted.id, spec.score, '[]', '[]', '[]', 'A summary.', 'parity', 'test', 1
from inserted join spec on inserted.answer = 'A practice answer for parity, number ' || spec.ord
where spec.score is not null;
set local role authenticated;
set local request.jwt.claims = '{"sub": "${uid}", "role": "authenticated"}';
select json_build_object(
  'picked', public.pick_round_scenarios(${c.seed}, ${c.size}),
  'now', now(),
  'scenarios', (select json_agg(json_build_object('id', id, 'slug', slug, 'title', title, 'skill', skill,
    'difficulty', difficulty, 'call_stage', call_stage, 'product_area', product_area))
    from public.scenarios where archived_at is null),
  'attempts', (select coalesce(json_agg(json_build_object('id', a.id, 'scenario_id', a.scenario_id,
    'skill', s.skill, 'difficulty', s.difficulty, 'score', e.score, 'created_at', a.created_at,
    'retired', s.archived_at is not null)), '[]')
    from public.attempts a join public.scenarios s on s.id = a.scenario_id
    left join public.evaluations e on e.attempt_id = a.id where a.user_id = '${uid}')
);
rollback;
`
}

type Result = { picked: string[]; now: string; scenarios: Candidate[]; attempts: PastAttempt[] }

describe.skipIf(!url)('pickRound matches public.pick_round_scenarios', () => {
  it.each(cases)('$name', (c) => {
    const out = execFileSync('psql', [url!, '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1'], {
      input: sqlFor(c),
      encoding: 'utf8',
    })
    const result = JSON.parse(out.trim()) as Result
    expect(productAreas).toContain(c.area)
    expect(result.picked).toHaveLength(c.size)
    const { picks } = pickRound(
      {
        scenarios: result.scenarios,
        area: c.area,
        role: c.role,
        attempts: result.attempts,
        now: new Date(result.now),
        seed: c.seed,
      },
      c.size,
    )
    expect(picks.map(({ scenario }) => scenario.id)).toEqual(result.picked)
  })
})
