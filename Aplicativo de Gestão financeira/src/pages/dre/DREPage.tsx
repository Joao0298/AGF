import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  calculateDRE,
  compareDREPeriods,
  downloadDREExcel,
  getDREIndicators,
  updateDREAccount,
  createDREAccount,
  createDREModel,
  DREAccount,
  DRECalculation,
  DREClassification,
  DREIndicators,
  DREComparison,
  DREModel,
  DREValueType,
  listDREAccounts,
  listDREModels,
  saveDREValue,
} from '../../features/dre/dreService';

const classificationLabel: Record<DREClassification, string> = {
  NONE: 'Não classificada', REVENUE: 'Receita bruta', DEDUCTIONS: 'Deduções', COSTS: 'Custos',
  OPERATING_EXPENSES: 'Despesas operacionais', FINANCIAL_INCOME: 'Receitas financeiras',
  FINANCIAL_EXPENSES: 'Despesas financeiras', OTHER_INCOME: 'Outras receitas',
  OTHER_EXPENSES: 'Outras despesas', TAXES: 'Impostos sobre resultado',
};

const money = (value: string | number) => Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const valueTypeLabel: Record<DREValueType, string> = {
  INPUT: 'Entrada manual',
  CALCULATED_SUM: 'Soma de contas filhas',
  CALCULATED_FORMULA: 'Fórmula matemática',
};

export default function DREPage() {
  const [models, setModels] = useState<DREModel[]>([]);
  const [selectedModelId, setSelectedModelId] = useState('');
  const [accounts, setAccounts] = useState<DREAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [modelName, setModelName] = useState('');
  const [modelDescription, setModelDescription] = useState('');
  const [code, setCode] = useState('');
  const [accountName, setAccountName] = useState('');
  const [parentId, setParentId] = useState('');
  const [valueType, setValueType] = useState<DREValueType>('INPUT');
  const [classification, setClassification] = useState<DREClassification>('NONE');
  const [indicators, setIndicators] = useState<DREIndicators | null>(null);
  const [savingClassificationId, setSavingClassificationId] = useState('');
  const [formula, setFormula] = useState('');
  const [period, setPeriod] = useState(() => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`; });
  const [calculation, setCalculation] = useState<DRECalculation | null>(null);
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [savingValueId, setSavingValueId] = useState('');
  const [comparisonPeriod, setComparisonPeriod] = useState(() => { const d = new Date(); d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; });
  const [comparison, setComparison] = useState<DREComparison | null>(null);
  const [comparing, setComparing] = useState(false);

  const selectedModel = models.find((model) => model.id === selectedModelId);
  const sortedAccounts = useMemo(
    () => [...accounts].sort((a, b) => a.sort_order - b.sort_order || a.code.localeCompare(b.code)),
    [accounts],
  );
  const accountMap = useMemo(() => new Map(accounts.map((account) => [account.id, account])), [accounts]);
  const getDepth = (account: DREAccount) => {
    let depth = 0;
    let parent = account.parent_id ? accountMap.get(account.parent_id) : undefined;
    const visited = new Set<string>();
    while (parent && !visited.has(parent.id)) {
      visited.add(parent.id);
      depth += 1;
      parent = parent.parent_id ? accountMap.get(parent.parent_id) : undefined;
    }
    return depth;
  };

  const loadModels = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listDREModels();
      setModels(data);
      setSelectedModelId((current) => current && data.some((item) => item.id === current) ? current : data[0]?.id ?? '');
    } catch {
      setError('Não foi possível carregar os modelos de DRE. Verifique sua sessão e a API.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadModels();
  }, []);

  useEffect(() => {
    if (!selectedModelId) {
      setAccounts([]);
      return;
    }
    let active = true;
    listDREAccounts(selectedModelId)
      .then((data) => { if (active) setAccounts(data); })
      .catch(() => { if (active) setError('Não foi possível carregar a estrutura deste modelo.'); });
    return () => { active = false; };
  }, [selectedModelId]);

  useEffect(() => {
    if (!selectedModelId) { setCalculation(null); return; }
    let active = true;
    calculateDRE(selectedModelId, period)
      .then((data) => {
        if (!active) return;
        setCalculation(data);
        setDraftValues(Object.fromEntries(data.lines.filter((line) => line.is_input).map((line) => [line.account_id, line.value])));
      })
      .catch(() => { if (active) { setCalculation(null); setError('Não foi possível calcular a DRE deste período. Verifique as fórmulas e referências.'); } });
    return () => { active = false; };
  }, [selectedModelId, period]);

  useEffect(() => {
    if (!selectedModelId) { setIndicators(null); return; }
    let active = true;
    getDREIndicators(selectedModelId, period)
      .then((data) => { if (active) setIndicators(data); })
      .catch(() => { if (active) setIndicators(null); });
    return () => { active = false; };
  }, [selectedModelId, period]);

  const handleClassificationChange = async (accountId: string, next: DREClassification) => {
    setSavingClassificationId(accountId);
    setError('');
    try {
      const updated = await updateDREAccount(accountId, { classification: next });
      setAccounts((current) => current.map((account) => account.id === accountId ? updated : account));
      const fresh = await calculateDRE(selectedModelId, period);
      setCalculation(fresh);
      const metrics = await getDREIndicators(selectedModelId, period);
      setIndicators(metrics);
    } catch {
      setError('Não foi possível atualizar a classificação da conta.');
    } finally {
      setSavingClassificationId('');
    }
  };

  const handleCompare = async () => {
    if (!selectedModelId || !comparisonPeriod || comparisonPeriod === period) return;
    setComparing(true);
    setError('');
    try {
      const result = await compareDREPeriods(selectedModelId, comparisonPeriod, period);
      setComparison(result);
    } catch {
      setComparison(null);
      setError('Não foi possível comparar os períodos. Verifique se a estrutura de contas é a mesma e se as fórmulas estão válidas.');
    } finally {
      setComparing(false);
    }
  };

  const handleExportExcel = async () => {
    if (!selectedModelId || !calculation) return;
    try {
      const file = await downloadDREExcel(selectedModelId, period);
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'DRE-' + period + '.xlsx';
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('Não foi possível gerar a planilha Excel desta competência.');
    }
  };

  const handleSaveValue = async (accountId: string) => {
    if (!selectedModelId) return;
    setSavingValueId(accountId);
    setError('');
    try {
      await saveDREValue(selectedModelId, accountId, period, draftValues[accountId] || '0');
      const updated = await calculateDRE(selectedModelId, period);
      setCalculation(updated);
      setDraftValues(Object.fromEntries(updated.lines.filter((line) => line.is_input).map((line) => [line.account_id, line.value])));
    } catch {
      setError('Não foi possível salvar o valor. Informe um número válido com até duas casas decimais.');
    } finally {
      setSavingValueId('');
    }
  };

  const handleCreateModel = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!modelName.trim()) return;
    setSaving(true);
    setError('');
    try {
      const created = await createDREModel({
        name: modelName.trim(),
        description: modelDescription.trim() || undefined,
      });
      setModels((current) => [...current, created].sort((a, b) => a.name.localeCompare(b.name)));
      setSelectedModelId(created.id);
      setModelName('');
      setModelDescription('');
    } catch {
      setError('Não foi possível criar o modelo. O nome pode já estar em uso.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateAccount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedModelId || !code.trim() || !accountName.trim()) return;
    setSaving(true);
    setError('');
    try {
      const created = await createDREAccount(selectedModelId, {
        code: code.trim(),
        name: accountName.trim(),
        parent_id: parentId || null,
        value_type: valueType,
        classification: valueType === 'INPUT' ? classification : 'NONE',
        formula: valueType === 'CALCULATED_FORMULA' ? formula.trim() : null,
        sort_order: accounts.length + 1,
      });
      setAccounts((current) => [...current, created]);
      setCode('');
      setAccountName('');
      setParentId('');
      setValueType('INPUT');
      setClassification('NONE');
      setFormula('');
    } catch {
      setError('Não foi possível adicionar a conta. Confira o código, a conta pai e os campos obrigatórios.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="flex h-64 items-center justify-center text-gray-600">Carregando modelos de DRE...</div>;
  }

  return (
    <div className="animate-fade-in space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-gray-900">Modelos de DRE</h1>
        <p className="mt-1 text-sm text-gray-600">Crie modelos e organize suas contas em uma estrutura hierárquica por empresa.</p>
      </header>

      {error && <div role="alert" className="rounded-md bg-red-50 p-4 text-sm text-red-800">{error}</div>}

      <section className="card space-y-4">
        <h2 className="text-lg font-semibold text-gray-900">Criar modelo</h2>
        <form onSubmit={handleCreateModel} className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <label className="text-sm text-gray-700">
            Nome do modelo
            <input className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2" value={modelName} onChange={(event) => setModelName(event.target.value)} minLength={2} maxLength={160} required />
          </label>
          <label className="text-sm text-gray-700 md:col-span-1">
            Descrição
            <input className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2" value={modelDescription} onChange={(event) => setModelDescription(event.target.value)} maxLength={500} />
          </label>
          <div className="flex items-end">
            <button className="w-full rounded-md bg-primary-600 px-4 py-2 font-medium text-white hover:bg-primary-700 disabled:opacity-50" type="submit" disabled={saving}>Criar modelo</button>
          </div>
        </form>
      </section>

      <section className="card space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Estrutura do modelo</h2>
            <p className="text-sm text-gray-600">Selecione um modelo para consultar e organizar suas contas.</p>
          </div>
          <select className="rounded-md border border-gray-300 px-3 py-2 text-sm" value={selectedModelId} onChange={(event) => setSelectedModelId(event.target.value)}>
            <option value="">Selecione um modelo</option>
            {models.map((model) => <option key={model.id} value={model.id}>{model.name}</option>)}
          </select>
        </div>

        {selectedModel ? (
          <>
            <div className="rounded-md bg-gray-50 p-3">
              <p className="font-medium text-gray-900">{selectedModel.name}</p>
              {selectedModel.description && <p className="mt-1 text-sm text-gray-600">{selectedModel.description}</p>}
            </div>

            <form onSubmit={handleCreateAccount} className="grid grid-cols-1 gap-3 border-b border-gray-200 pb-5 md:grid-cols-2 xl:grid-cols-5">
              <label className="text-sm text-gray-700">Código
                <input className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2" value={code} onChange={(event) => setCode(event.target.value)} maxLength={40} required />
              </label>
              <label className="text-sm text-gray-700">Nome da conta
                <input className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2" value={accountName} onChange={(event) => setAccountName(event.target.value)} maxLength={180} required />
              </label>
              <label className="text-sm text-gray-700">Conta superior
                <select className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2" value={parentId} onChange={(event) => setParentId(event.target.value)}>
                  <option value="">Sem conta superior</option>
                  {sortedAccounts.filter((account) => account.is_active).map((account) => <option key={account.id} value={account.id}>{account.code} — {account.name}</option>)}
                </select>
              </label>
              <label className="text-sm text-gray-700">Tipo de valor
                <select className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2" value={valueType} onChange={(event) => setValueType(event.target.value as DREValueType)}>
                  <option value="INPUT">Entrada manual</option>
                  <option value="CALCULATED_SUM">Soma de contas filhas</option>
                  <option value="CALCULATED_FORMULA">Fórmula matemática</option>
                </select>
              </label>
              {valueType === 'INPUT' && <label className="text-sm text-gray-700">Classificação gerencial
                <select className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2" value={classification} onChange={(event) => setClassification(event.target.value as DREClassification)}>
                  {Object.entries(classificationLabel).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </label>}
              <div className="flex items-end">
                <button className="w-full rounded-md bg-gray-900 px-4 py-2 font-medium text-white hover:bg-gray-800 disabled:opacity-50" type="submit" disabled={saving}>Adicionar conta</button>
              </div>
              {valueType === 'CALCULATED_FORMULA' && <label className="text-sm text-gray-700 md:col-span-2 xl:col-span-5">Fórmula (use referências como {'{3.1} - {3.2}'})
                <input className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2" value={formula} onChange={(event) => setFormula(event.target.value)} maxLength={1000} required />
              </label>}
            </form>

            <div className="overflow-x-auto">
              {sortedAccounts.length === 0 ? <p className="py-8 text-center text-sm text-gray-600">Este modelo ainda não possui contas.</p> : (
                <table className="min-w-full divide-y divide-gray-200 text-sm">
                  <thead><tr className="text-left text-gray-600"><th className="px-3 py-2">Código</th><th className="px-3 py-2">Conta</th><th className="px-3 py-2">Tipo</th><th className="px-3 py-2">Classificação gerencial</th><th className="px-3 py-2">Status</th></tr></thead>
                  <tbody className="divide-y divide-gray-100">
                    {sortedAccounts.map((account) => {
                      const depth = getDepth(account);
                      return <tr key={account.id}>
                        <td className="whitespace-nowrap px-3 py-3 font-mono">{account.code}</td>
                        <td className="px-3 py-3"><span style={{ paddingLeft: depth * 20 }} className="font-medium text-gray-900">{account.name}</span></td>
                        <td className="px-3 py-3 text-gray-600">{valueTypeLabel[account.value_type]}</td>
                        <td className="px-3 py-3">
                          {account.value_type === 'INPUT' ? (
                            <select aria-label={"Classificação de " + account.name} className="rounded-md border border-gray-300 px-2 py-1.5 text-xs" value={account.classification} disabled={!account.is_active || savingClassificationId === account.id} onChange={(event) => void handleClassificationChange(account.id, event.target.value as DREClassification)}>
                              {Object.entries(classificationLabel).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                            </select>
                          ) : <span className="text-xs text-gray-600">Calculada</span>}
                        </td>
                        <td className="px-3 py-3">{account.is_active ? 'Ativa' : 'Inativa'}</td>
                      </tr>;
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </>
        ) : <p className="py-8 text-center text-sm text-gray-600">Crie ou selecione um modelo para começar a estruturar a DRE.</p>}
      </section>

      {selectedModel && indicators && (
        <section className="card space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Indicadores gerenciais</h2>
              <p className="text-sm text-gray-600">Apuração de {indicators.period} com base nas contas de entrada classificadas.</p>
            </div>
            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-600">{indicators.classified_input_count} contas classificadas</span>
          </div>
          {indicators.classified_input_count === 0 && (
            <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">Classifique as contas de entrada na estrutura acima para habilitar os indicadores. Nenhum valor será presumido pela descrição da conta.</p>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[
              ['Receita bruta', indicators.revenue],
              ['Receita líquida', indicators.net_revenue],
              ['Lucro bruto', indicators.gross_profit],
              ['Resultado operacional', indicators.operating_result],
              ['Resultado líquido', indicators.net_result],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-lg bg-gray-50 p-4">
                <p className="text-xs font-medium text-gray-600">{label}</p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-gray-900">{money(String(value))}</p>
              </div>
            ))}
            <div className="rounded-lg bg-gray-50 p-4">
              <p className="text-xs font-medium text-gray-600">Margens bruta / operacional / líquida</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-gray-900">
                {[indicators.gross_margin_percent, indicators.operating_margin_percent, indicators.net_margin_percent].map((v) => v === null ? '—' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%').join(' / ')}
              </p>
            </div>
          </div>
          <div>
            <h3 className="mb-3 text-sm font-semibold text-gray-800">Evolução do resultado líquido — últimos 12 meses</h3>
            <div className="space-y-2">
              {indicators.monthly_trend.map((item) => {
                const max = Math.max(1, ...indicators.monthly_trend.map((point) => Math.abs(Number(point.net_result))));
                const width = Math.max(1, Math.abs(Number(item.net_result)) / max * 100);
                return (
                  <div key={item.period} className="grid grid-cols-[4.5rem_1fr_8rem] items-center gap-2 text-xs">
                    <span className="text-gray-600">{item.period}</span>
                    <div className="h-3 overflow-hidden rounded bg-gray-100">
                      <div className={Number(item.net_result) < 0 ? 'h-full rounded bg-rose-500' : 'h-full rounded bg-primary-600'} style={{ width: width + '%' }} />
                    </div>
                    <span className="text-right tabular-nums text-gray-700">{money(item.net_result)}</span>
                  </div>
                );
              })}
            </div>
          </div>
          <p className="text-xs text-gray-600">Cálculos: receita líquida = receita bruta − deduções; lucro bruto = receita líquida − custos; resultado operacional = lucro bruto − despesas operacionais; resultado líquido considera também resultado financeiro, outras receitas/despesas e impostos classificados. Margens usam receita líquida como base.</p>
        </section>
      )}

      {selectedModel && (
        <section className="card space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Apuração mensal da DRE</h2>
              <p className="text-sm text-gray-600">Informe os valores nas contas de entrada. Totais e fórmulas são recalculados automaticamente.</p>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <label className="text-sm text-gray-700">Período
                <input type="month" className="mt-1 block rounded-md border border-gray-300 px-3 py-2" value={period} onChange={(event) => { setPeriod(event.target.value); setComparison(null); }} />
              </label>
              <button type="button" onClick={() => void handleExportExcel()} disabled={!calculation} className="rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50">Exportar Excel (.xlsx)</button>
              <button type="button" onClick={() => window.print()} disabled={!calculation} className="rounded-md bg-gray-900 px-3 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50">Imprimir / Salvar PDF</button>
            </div>
          </div>
          {!calculation ? (
            <p className="py-6 text-center text-sm text-gray-600">Carregando cálculo do período...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead><tr className="text-left text-gray-600"><th className="px-3 py-2">Código</th><th className="px-3 py-2">Conta</th><th className="px-3 py-2">Tipo</th><th className="px-3 py-2">Valor (R$)</th><th className="px-3 py-2">Ação</th></tr></thead>
                <tbody className="divide-y divide-gray-100">
                  {calculation.lines.map((line) => (
                    <tr key={line.account_id}>
                      <td className="whitespace-nowrap px-3 py-3 font-mono">{line.code}</td>
                      <td className="px-3 py-3 font-medium text-gray-900">{line.name}</td>
                      <td className="px-3 py-3 text-gray-600">{valueTypeLabel[line.value_type]}</td>
                      <td className="px-3 py-3">
                        {line.is_input ? (
                          <input
                            aria-label={"Valor de " + line.name}
                            type="number"
                            min="0"
                            step="0.01"
                            className="w-36 rounded-md border border-gray-300 px-2 py-1.5 text-right"
                            value={draftValues[line.account_id] ?? line.value}
                            onChange={(event) => setDraftValues((current) => ({ ...current, [line.account_id]: event.target.value }))}
                          />
                        ) : <span className="font-semibold tabular-nums">{Number(line.value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>}
                      </td>
                      <td className="px-3 py-3">
                        {line.is_input && (
                          <button
                            type="button"
                            className="rounded-md bg-primary-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-primary-700 disabled:opacity-50"
                            disabled={savingValueId === line.account_id}
                            onClick={() => void handleSaveValue(line.account_id)}
                          >{savingValueId === line.account_id ? 'Salvando...' : 'Salvar'}</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-xs text-gray-600">Fórmulas aceitam referências no formato {'{código}'} e operadores +, -, * e / com parênteses. Valores de entrada são armazenados por empresa, conta e mês.</p>
        </section>
      )}

      {selectedModel && (
        <section className="card space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Comparativo entre competências</h2>
            <p className="text-sm text-gray-600">Compare os valores calculados de cada conta e acompanhe a variação nominal e percentual.</p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm text-gray-700">Competência anterior
              <input type="month" className="mt-1 block rounded-md border border-gray-300 px-3 py-2" value={comparisonPeriod} onChange={(event) => setComparisonPeriod(event.target.value)} />
            </label>
            <span className="pb-2 text-sm text-gray-600">Comparada com {period}</span>
            <button type="button" onClick={() => void handleCompare()} disabled={comparing || !period || !comparisonPeriod || period === comparisonPeriod} className="rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50">{comparing ? 'Comparando...' : 'Gerar comparativo'}</button>
          </div>
          {comparison && (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead><tr className="text-left text-gray-600"><th className="px-3 py-2">Código</th><th className="px-3 py-2">Conta</th><th className="px-3 py-2">{comparison.previous_period}</th><th className="px-3 py-2">{comparison.current_period}</th><th className="px-3 py-2">Variação</th><th className="px-3 py-2">Variação %</th></tr></thead>
                <tbody className="divide-y divide-gray-100">
                  {comparison.lines.map((line) => (
                    <tr key={line.account_id}>
                      <td className="px-3 py-3 font-mono">{line.code}</td>
                      <td className="px-3 py-3 font-medium">{line.name}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{Number(line.previous_value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{Number(line.current_value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{Number(line.variance).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{line.variance_percent === null ? '—' : Number(line.variance_percent).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-xs text-gray-600">Percentual não é exibido quando a competência anterior tem valor zero. O comparativo exige a mesma estrutura de contas nos dois períodos.</p>
            </div>
          )}
        </section>
      )}

      <p className="text-xs text-gray-600">Relatórios exibem as linhas configuradas no modelo. A classificação contábil de receita, custos e despesas depende da configuração das contas e fórmulas pelo usuário.</p>
    </div>
  );
}
