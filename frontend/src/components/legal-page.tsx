import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string
  updated: string
  children: ReactNode
}) {
  return (
    <section className="mx-auto max-w-2xl px-6 py-16">
      <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-ink">
        <ArrowLeft className="size-3.5" /> Back home
      </Link>
      <p className="mt-6 text-xs font-medium uppercase tracking-wide text-muted-foreground">Last updated {updated}</p>
      <h1 className="mt-2 font-heading text-3xl font-medium text-ink">{title}</h1>
      <div className="mt-8 flex flex-col gap-6 text-sm leading-relaxed text-muted-foreground [&_h2]:font-heading [&_h2]:text-base [&_h2]:font-medium [&_h2]:text-ink [&_strong]:font-medium [&_strong]:text-ink">
        {children}
      </div>
    </section>
  )
}
