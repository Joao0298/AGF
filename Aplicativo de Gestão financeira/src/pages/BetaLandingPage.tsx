import { ArrowUpRightIcon, ChartBarIcon, BuildingOffice2Icon, ClipboardDocumentListIcon, ShieldCheckIcon, WalletIcon } from '@heroicons/react/24/outline';

const modules = [
  { icon: WalletIcon, title: 'Fluxo de caixa', description: 'Organize receitas, despesas, contas, categorias e movimenta\u00e7\u00f5es por empresa.' },
  { icon: ClipboardDocumentListIcon, title: 'DRE din\u00e2mica', description: 'Estruture contas hier\u00e1rquicas, entradas mensais e f\u00f3rmulas gerenciais configur\u00e1veis.' },
  { icon: ChartBarIcon, title: 'Indicadores gerenciais', description: 'Acompanhe resultados, margens e comparativos com base nas classifica\u00e7\u00f5es configuradas.' },
];

export default function BetaLandingPage() {
  return (
    <main className="min-h-screen w-full overflow-x-hidden bg-[var(--agf-canvas)] text-[var(--agf-ink)]">
      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-5 py-6 sm:px-8">
        <a href="/" className="flex shrink-0 items-center gap-3" aria-label="AGF in&iacute;cio">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--agf-primary)] text-lg font-bold text-white">A</span>
          <span className="text-lg font-bold tracking-tight">AGF<span className="ml-1 font-medium text-[var(--agf-muted)]">Finance</span></span>
        </a>
        <span className="shrink-0 rounded-full border border-[var(--agf-line)] bg-white px-2 py-1.5 text-[10px] font-semibold uppercase tracking-normal sm:px-3 sm:text-xs sm:tracking-[0.14em] text-[var(--agf-primary)]">Pr&eacute;via beta</span>
      </header>

      <section className="relative mx-auto grid w-full min-w-0 grid-cols-1 max-w-7xl items-center gap-12 px-5 pb-20 pt-10 sm:px-8 lg:grid-cols-[1.05fr_.95fr] lg:gap-16 lg:pb-28 lg:pt-16">
        <div className="absolute -right-32 -top-28 h-96 w-96 rounded-full bg-teal-100/70 blur-3xl" aria-hidden="true" />
        <div className="relative min-w-0">
          <p className="mb-5 inline-flex max-w-full items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600" /> Gest&atilde;o financeira empresarial
          </p>
          <h1 className="w-full min-w-0 max-w-[calc(100vw-2.5rem)] break-words text-3xl sm:max-w-2xl sm:text-5xl font-bold leading-[1.08] tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
            Mais clareza sobre o resultado da sua empresa.
          </h1>
          <p className="mt-6 w-full min-w-0 max-w-[calc(100vw-2.5rem)] break-words text-base sm:max-w-xl leading-8 text-slate-600 sm:text-lg">
            Organize o fluxo de caixa, estruture uma DRE gerencial din&acirc;mica e acompanhe indicadores em uma plataforma com dados isolados por empresa.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <a href="#recursos" className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--agf-primary)] px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-teal-900/10 transition hover:bg-[var(--agf-primary-hover)] focus:outline-none focus:ring-2 focus:ring-teal-700 focus:ring-offset-2 sm:w-auto">
              Explorar recursos <ArrowUpRightIcon className="h-4 w-4" />
            </a>
            <a href="https://github.com/Joao0298/AGF" target="_blank" rel="noreferrer" className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-teal-700 focus:ring-offset-2 sm:w-auto">
              Ver projeto no GitHub
            </a>
          </div>
          <div className="mt-8 flex items-start gap-3 text-sm leading-6 text-slate-500">
            <ShieldCheckIcon className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
            <p>Pr&eacute;via p&uacute;blica est&aacute;tica: n&atilde;o exige cadastro, n&atilde;o envia dados e n&atilde;o conecta a uma API financeira.</p>
          </div>
        </div>

        <div className="relative min-w-0 w-full">
          <div className="absolute -inset-5 rounded-[2rem] bg-gradient-to-br from-teal-100 via-cyan-50 to-white blur-xl" aria-hidden="true" />
          <div className="relative w-full min-w-0 rounded-[1.75rem] border border-slate-200 bg-white p-5 shadow-2xl shadow-slate-900/10 sm:p-7">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-5">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">AGF workspace</p>
                <h2 className="mt-1 text-lg font-bold text-slate-900">Vis&atilde;o gerencial</h2>
              </div>
              <span className="shrink-0 rounded-lg bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800">Preview</span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="min-w-0 rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-medium text-slate-500">Fluxo de caixa</p>
                <div className="mt-3 flex items-end gap-1.5">
                  {[34, 54, 42, 72, 60, 86, 68, 96].map((height, index) => <span key={index} className="flex-1 rounded-t bg-teal-600/80" style={{ height: height + 'px' }} />)}
                </div>
                <p className="mt-3 text-xs text-slate-500">Receitas e despesas</p>
              </div>
              <div className="min-w-0 rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-medium text-slate-500">Estrutura DRE</p>
                <div className="mt-4 space-y-2.5">
                  {['Receita bruta', 'Dedu\u00e7\u00f5es', 'Custos', 'Resultado'].map((item, index) => <div key={item} className="flex items-center gap-2"><span className="h-2 w-2 shrink-0 rounded-sm" style={{ backgroundColor: ['#0F766E', '#94A3B8', '#64748B', '#0F766E'][index] }} /><span className="text-xs text-slate-600">{item}</span></div>)}
                </div>
                <p className="mt-4 text-xs text-slate-500">Contas configur&aacute;veis</p>
              </div>
            </div>
            <div className="mt-3 rounded-2xl border border-slate-100 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-800">Indicadores gerenciais</p>
                <span className="text-xs text-slate-400">Exemplo visual</span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {['Receita l\u00edquida', 'Resultado', 'Margens'].map((item) => <div key={item} className="min-w-0 rounded-xl bg-slate-50 p-3"><div className="mb-2 h-1.5 w-8 rounded-full bg-teal-600/70" /><p className="text-[11px] font-medium leading-4 text-slate-500">{item}</p><p className="mt-1 text-xs font-semibold text-slate-700">Configur&aacute;vel</p></div>)}
              </div>
            </div>
            <p className="mt-4 text-center text-[11px] text-slate-400">Ilustra&ccedil;&atilde;o de interface — sem valores financeiros reais.</p>
          </div>
        </div>
      </section>

      <section id="recursos" className="border-y border-slate-200 bg-white py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-700">M&oacute;dulos do produto</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Uma base organizada para decis&otilde;es melhores.</h2>
            <p className="mt-4 leading-7 text-slate-600">O AGF re&uacute;ne rotinas de gest&atilde;o financeira em uma experi&ecirc;ncia &uacute;nica. Os recursos abaixo representam funcionalidades implementadas no MVP; integra&ccedil;&otilde;es e automa&ccedil;&otilde;es adicionais continuam em evolu&ccedil;&atilde;o.</p>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {modules.map(({ icon: Icon, title, description }) => (
              <article key={title} className="rounded-2xl border border-slate-200 bg-white p-6 transition hover:-translate-y-1 hover:shadow-lg hover:shadow-slate-900/5">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><Icon className="h-5 w-5" /></span>
                <h3 className="mt-5 text-lg font-bold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <div className="flex flex-col gap-5 rounded-3xl bg-slate-950 p-7 text-white sm:p-10 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-sm font-semibold text-teal-300"><BuildingOffice2Icon className="h-4 w-4" /> Beta de avalia&ccedil;&atilde;o</div>
            <h2 className="mt-3 text-2xl font-bold sm:text-3xl">Conhe&ccedil;a a proposta e acompanhe a evolu&ccedil;&atilde;o.</h2>
            <p className="mt-3 text-sm leading-6 text-slate-300">Esta p&aacute;gina n&atilde;o recebe cadastros nem dados financeiros. Para testar o MVP completo, siga o quickstart local documentado no reposit&oacute;rio.</p>
          </div>
          <a href="https://github.com/Joao0298/AGF#quickstart" target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3.5 text-sm font-bold text-slate-950 transition hover:bg-teal-50 focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-slate-950">Quickstart no GitHub <ArrowUpRightIcon className="h-4 w-4" /></a>
        </div>
        <p className="mt-8 text-xs leading-6 text-slate-500">O AGF &eacute; uma ferramenta de gest&atilde;o e an&aacute;lise financeira. N&atilde;o substitui servi&ccedil;os de contador ou consultor financeiro, n&atilde;o constitui aconselhamento de investimento e n&atilde;o promete resultados ou rentabilidade. Confira e valide os dados e crit&eacute;rios utilizados antes de tomar decis&otilde;es.</p>
      </section>

      <footer className="border-t border-slate-200 bg-white px-5 py-6 text-center text-xs text-slate-500">&copy; 2026 AGF &middot; Plataforma de gest&atilde;o financeira empresarial &middot; Pr&eacute;via beta sem coleta de dados</footer>
    </main>
  );
}
