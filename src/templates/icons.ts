import {
  Activity,
  Brain,
  Coffee,
  Droplet,
  Dumbbell,
  Flame,
  Footprints,
  GlassWater,
  Heart,
  Moon,
  Pill,
  Scale,
  Smile,
  Thermometer,
  Wallet,
  Zap,
  type LucideIcon,
} from 'lucide-react'

/** The icons a metric can use. The name is what the database stores */
export const metricIcons = {
  smile: { label: 'Smiley', icon: Smile },
  'glass-water': { label: 'Glass of water', icon: GlassWater },
  scale: { label: 'Scale', icon: Scale },
  moon: { label: 'Moon', icon: Moon },
  heart: { label: 'Heart', icon: Heart },
  brain: { label: 'Brain', icon: Brain },
  activity: { label: 'Activity', icon: Activity },
  droplet: { label: 'Drop', icon: Droplet },
  flame: { label: 'Flame', icon: Flame },
  dumbbell: { label: 'Dumbbell', icon: Dumbbell },
  pill: { label: 'Pill', icon: Pill },
  coffee: { label: 'Coffee', icon: Coffee },
  footprints: { label: 'Footprints', icon: Footprints },
  wallet: { label: 'Wallet', icon: Wallet },
  thermometer: { label: 'Thermometer', icon: Thermometer },
  zap: { label: 'Lightning', icon: Zap },
} satisfies Record<string, { label: string; icon: LucideIcon }>

export type IconName = keyof typeof metricIcons

export const iconNames = Object.keys(metricIcons) as [IconName, ...IconName[]]

export function metricIcon(name: string): LucideIcon | undefined {
  return name in metricIcons ? metricIcons[name as IconName].icon : undefined
}
