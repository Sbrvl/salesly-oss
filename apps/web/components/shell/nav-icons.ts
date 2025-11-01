import {
  ChartNoAxesColumnIcon,
  HistoryIcon,
  MicIcon,
  SettingsIcon,
  type LucideIcon,
} from 'lucide-react'
import type { AppHref } from '@/lib/navigation'

export const navIcons: Record<AppHref, LucideIcon> = {
  '/practice': MicIcon,
  '/history': HistoryIcon,
  '/progress': ChartNoAxesColumnIcon,
  '/settings': SettingsIcon,
}
