import {
  Flag,
  FolderOpen,
  Gauge,
  LayoutTemplate,
  Palette,
  Repeat,
  Shapes,
  Star,
  Tag,
  type LucideIcon,
} from 'lucide-react'
import type { ComponentType } from 'react'
import { CategoriesSection, TagsSection } from './ColoredSection'
import { FrequenciesSection } from './FrequenciesSection'
import { MetricsSection } from './MetricsSection'
import { PrioritiesSection } from './PrioritiesSection'
import { RatingScalesSection } from './RatingScalesSection'
import { FocusGroupsSection } from '@/schedules/FocusGroupsSection'
import { SchedulesSection } from '@/schedules/SchedulesSection'
import { TypesSection } from './TypesSection'

export interface TemplateSection {
  /** The last part of the address */
  slug: string
  title: string
  description: string
  icon: LucideIcon
  Component: ComponentType
}

/** In the order shown on the Templates page */
export const templateSections: TemplateSection[] = [
  {
    slug: 'schedule-templates',
    title: 'Schedules',
    description: 'Routines you can apply to a day',
    icon: LayoutTemplate,
    Component: SchedulesSection,
  },
  {
    slug: 'types',
    title: 'Types',
    description: 'Types of blocks, such as tasks, habits and events',
    icon: Shapes,
    Component: TypesSection,
  },
  {
    slug: 'metrics',
    title: 'Metrics',
    description: 'Daily values to track',
    icon: Gauge,
    Component: MetricsSection,
  },
  {
    slug: 'rating-scales',
    title: 'Rating scales',
    description: 'Ways to rate how a block went',
    icon: Star,
    Component: RatingScalesSection,
  },
  {
    slug: 'categories',
    title: 'Categories',
    description: 'Areas of life, such as Work or Health',
    icon: FolderOpen,
    Component: CategoriesSection,
  },
  {
    slug: 'tags',
    title: 'Tags',
    description: 'Short labels to find related blocks',
    icon: Tag,
    Component: TagsSection,
  },
  {
    slug: 'priorities',
    title: 'Priorities',
    description: 'Where blocks sit when they overlap',
    icon: Flag,
    Component: PrioritiesSection,
  },
  {
    slug: 'frequencies',
    title: 'Frequencies',
    description: 'How often blocks without a fixed schedule repeat',
    icon: Repeat,
    Component: FrequenciesSection,
  },
  {
    slug: 'focus',
    title: 'Focus and moods',
    description: 'Groups for your schedules',
    icon: Palette,
    Component: FocusGroupsSection,
  },
]
