import type { ReactNode } from 'react'

export function AuthLayout({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <title>{`${title} · Daily Journ`}</title>
      <div className="w-full max-w-sm rounded-xl border bg-card p-6 text-card-foreground">
        <p className="text-sm font-semibold text-primary">Daily Journ</p>
        <h1 className="mt-1 mb-5 text-2xl font-semibold">{title}</h1>
        {children}
      </div>
    </main>
  )
}
