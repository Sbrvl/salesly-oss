import { redirect } from 'next/navigation'
import { getOpenRoundId } from '@/lib/data/rounds'

/** The round in progress, or Practice when there is none: where "Go to your new round" leads. */
export default async function LatestRoundPage() {
  const id = await getOpenRoundId()
  redirect(id ? `/practice/rounds/${id}` : '/practice')
}
