import { ArrowLeft, ArrowRight, ArrowUpRight, FileText, Home, School, UsersRound, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useRegistry } from '../context/RegistryContext';
import { DATABASE_REGISTRY } from '../data/registryApi';
import { usePageMetadata } from '../hooks/usePageMetadata';
import { buildCampusPath } from '../middleware/tenantRouting';
import { editorPath } from '../puck/pageModel';
import { SiteShell } from './SiteShell';

type PageCardProps = {
  title: string;
  description: string;
  eyebrow: string;
  icon: LucideIcon;
  editPath: string;
  publicPath: string;
};

function PageCard({ title, description, eyebrow, icon: Icon, editPath, publicPath }: PageCardProps) {
  return <li className="site-card flex min-w-0 flex-col rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#1E3A5F] dark:bg-[#0E1C33] sm:p-6">
    <div className="flex items-start justify-between gap-4">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#F4E8EA] text-[#8B1E24] dark:bg-[#341E2B] dark:text-[#FCA5A5]"><Icon className="size-5" aria-hidden="true" /></span>
      <span className="site-kicker pt-1 text-[10px] font-bold text-[#64748B] dark:text-slate-400">{eyebrow}</span>
    </div>
    <h3 className="mt-5 font-display text-lg font-bold text-[#0B2240] dark:text-white">{title}</h3>
    <p className="mt-1.5 flex-1 text-sm leading-6 text-[#475569] dark:text-slate-300">{description}</p>
    <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-[#E2E8F0] pt-5 dark:border-[#1E3A5F]">
      <Link to={editPath} className="site-action inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#8B1E24] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#A61C24]">Edit page<ArrowRight className="size-4" aria-hidden="true" /></Link>
      <Link to={publicPath} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#0B2240] underline-offset-4 hover:underline dark:text-slate-100">View page<ArrowUpRight className="size-4" aria-hidden="true" /></Link>
    </div>
  </li>;
}

export function EditorLanding() {
  const { campuses } = useRegistry();
  usePageMetadata({ title: 'Manage pages | Pioneer Clubs', description: 'Choose a Pioneer Clubs page to edit.', canonicalPath: '/editor', indexable: false });

  return <SiteShell>
    <main className="flex-1">
      <section className="site-hero bg-[#0B2240] text-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-end">
          <div>
            <Link to="/my" className="mb-7 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-200 underline-offset-4 hover:text-white hover:underline"><ArrowLeft className="size-4" aria-hidden="true" />My space</Link>
            <p className="site-kicker text-xs font-bold text-[#F7D46B]">Pioneer Clubs · Editor</p>
            <h1 className="mt-3 font-display text-4xl font-bold leading-tight tracking-tight sm:text-5xl">Manage pages</h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-slate-200">Choose a page, make your changes, and see how it looks on the site.</p>
          </div>
          <div className="rounded-2xl border border-white/20 bg-white/10 p-5">
            <p className="site-kicker text-[10px] font-bold text-[#F7D46B]">How saving works</p>
            <p className="mt-2 text-sm leading-6 text-slate-100">{DATABASE_REGISTRY ? 'Your changes save as shared drafts. An administrator publishes them when they are ready.' : 'Your changes save in this browser until they are reviewed and deployed.'}</p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-12 px-4 py-10 sm:px-6 sm:py-14">
        <section aria-labelledby="site-pages-heading">
          <div className="mb-5">
            <p className="site-kicker text-[11px] font-bold text-[#8B1E24] dark:text-[#FCA5A5]">Across Pioneer Clubs</p>
            <h2 id="site-pages-heading" className="mt-2 font-display text-2xl font-bold text-[#0B2240] dark:text-white">Site pages</h2>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            <PageCard title="Home page" description="The welcome page for students, families, and club leaders." eyebrow="Home" icon={Home} editPath={editorPath({ kind: 'home' })} publicPath="/" />
            <PageCard title="Credits page" description="Acknowledgments and sources behind the site." eyebrow="Credits" icon={FileText} editPath={editorPath({ kind: 'credits' })} publicPath="/credits" />
          </ul>
        </section>

        <section aria-labelledby="campus-pages-heading">
          <div className="mb-5">
            <p className="site-kicker text-[11px] font-bold text-[#8B1E24] dark:text-[#FCA5A5]">For each school</p>
            <h2 id="campus-pages-heading" className="mt-2 font-display text-2xl font-bold text-[#0B2240] dark:text-white">Campus pages</h2>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {campuses.map((campus) => <PageCard key={campus.id} title={campus.name} description={`Introduce ${campus.shortName} and its student clubs.`} eyebrow="Campus" icon={School} editPath={editorPath({ kind: 'campus', campusSlug: campus.slug })} publicPath={buildCampusPath(campus.slug)} />)}
          </ul>
        </section>

        <section aria-labelledby="directory-heading" className="site-card overflow-hidden rounded-3xl border border-[#D4AF37]/40 bg-white dark:border-[#6B5A36] dark:bg-[#0E1C33]">
          <div className="flex flex-col gap-6 p-6 sm:p-8 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#FFF4D7] text-[#8B1E24] dark:bg-[#26364A] dark:text-[#F7D46B]"><UsersRound className="size-6" aria-hidden="true" /></span>
              <div>
                <p className="site-kicker text-[10px] font-bold text-[#8B1E24] dark:text-[#FCA5A5]">Shared directory</p>
                <h2 id="directory-heading" className="mt-1 font-display text-xl font-bold text-[#0B2240] dark:text-white">Clubs and schools</h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-[#475569] dark:text-slate-300">Add clubs, update their details, and manage the schools they belong to.</p>
              </div>
            </div>
            <Link to="/?manage=manage" className="site-action inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0B2240] px-5 py-3 text-sm font-semibold text-white dark:bg-[#8B1E24]">Manage directory<ArrowRight className="size-4" aria-hidden="true" /></Link>
          </div>
        </section>
      </div>
    </main>
  </SiteShell>;
}
