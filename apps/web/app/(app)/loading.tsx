import { CardGridSkeleton, PageHeaderSkeleton } from '@/components/loading-skeleton'

export default function AppLoading() {
  return (
    <>
      <PageHeaderSkeleton />
      <CardGridSkeleton />
    </>
  )
}
