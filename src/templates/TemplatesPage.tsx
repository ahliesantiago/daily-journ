import { ArrowLeft } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router'
import { Page } from '@/pages/Page'
import { templates } from '@/pages/pages'
import { templateSections } from './sections'

export function TemplatesPage() {
  return (
    <Page page={templates}>
      <nav aria-label="Template lists">
        <ul className="grid max-w-4xl gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {templateSections.map(({ slug, title, description, icon: Icon }) => (
            <li key={slug}>
              <Link
                to={`${templates.path}/${slug}`}
                className="flex h-full items-start gap-3 rounded-xl border bg-card p-4 text-card-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
              >
                <span className="rounded-full bg-highlight p-2.5 text-highlight-foreground">
                  <Icon aria-hidden className="size-5" />
                </span>
                <span>
                  <span className="block font-medium">{title}</span>
                  <span className="block text-sm text-muted-foreground">{description}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </Page>
  )
}

export function TemplateSectionPage() {
  const { section } = useParams()
  const found = templateSections.find(({ slug }) => slug === section)
  if (!found) return <Navigate to={templates.path} replace />

  return (
    <Page
      page={templates}
      title={found.title}
      above={
        <Link
          to={templates.path}
          className="inline-flex self-start md:mb-3 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft aria-hidden className="size-4" />
          Templates
        </Link>
      }
    >
      <found.Component />
    </Page>
  )
}
