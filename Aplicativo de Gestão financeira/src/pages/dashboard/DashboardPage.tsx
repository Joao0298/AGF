import { useEffect, useMemo, useState } from 'react';
import FinancialChart from '../../components/dashboard/FinancialChart';
import {
  FinanceCategory,
  FinanceTransaction,
  listCategories,
  listTransactions,
} from '../../features/cashflow/financeService';

const money = (value: number) => new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
}).format(value);

const DashboardPage = () => {
  const [transactions, setTransactions] = useState<FinanceTransaction[]>([]);
  const [categories, setCategories] = useState<FinanceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([listTransactions(), listCategories()])
      .then(([items, categoryItems]) => {
        if (!active) return;
        setTransactions(items);
        setCategories(categoryItems);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const response = (err as { response?: { status?: number; data?: { detail?: string } } })?.response;
        setError(response?.status === 401
          ? 'Sua sessão expirou. Entre novamente para consultar os dados financeiros.'
          : response?.data?.detail || 'Não foi possível carregar os dados financeiros reais. Verifique a API e tente novamente.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const summary = useMemo(() => {
    const paid = transactions.filter(item => item.status === 'paid');
    const income = paid.filter(item => item.transaction_type === 'income')
      .reduce((sum, item) => sum + Number(item.amount), 0);
    const expense = paid.filter(item => item.transaction_type === 'expense')
      .reduce((sum, item) => sum + Number(item.amount), 0);
    return { income, expense, balance: income - expense };
  }, [transactions]);

  const daily = useMemo(() => {
    const days = Array.from({ length: 14 }, (_, index) => {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - (13 - index));
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      const items = transactions.filter(item => item.status === 'paid' && item.transaction_date === key);
      return {
        label: date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
        income: items.filter(item => item.transaction_type === 'income').reduce((sum, item) => sum + Number(item.amount), 0),
        expense: items.filter(item => item.transaction_type === 'expense').reduce((sum, item) => sum + Number(item.amount), 0),
      };
    });
    return days;
  }, [transactions]);

  const categoryNames = useMemo(
    () => new Map(categories.map(item => [item.id, item.name])),
    [categories],
  );
  const recent = [...transactions]
    .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date))
    .slice(0, 5);

  if (loading) return <div className="flex h-64 items-center justify-center text-gray-600">Carregando indicadores financeiros reais...</div>;

  return (
    <div className="animate-fade-in space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard Financeiro</h1>
        <p className="mt-1 text-sm text-gray-600">Indicadores calculados a partir dos lançamentos da empresa autenticada</p>
      </header>

      {error && <div role="alert" className="rounded-md bg-red-50 p-4 text-sm text-red-800">{error}</div>}

      <section className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div className="metric-card"><p className="metric-title">Receitas realizadas</p><p className="metric-value text-success-700">{money(summary.income)}</p></div>
        <div className="metric-card"><p className="metric-title">Despesas realizadas</p><p className="metric-value text-danger-700">{money(summary.expense)}</p></div>
        <div className="metric-card"><p className="metric-title">Saldo realizado</p><p className="metric-value">{money(summary.balance)}</p></div>
      </section>

      <section className="card">
        <h2 className="mb-1 text-lg font-medium text-gray-900">Movimentação realizada — últimos 14 dias</h2>
        <p className="mb-4 text-sm text-gray-600">Somente lançamentos marcados como pagos/recebidos.</p>
        <FinancialChart
          type="bar"
          title="Receitas e despesas realizadas"
          data={{
            labels: daily.map(item => item.label),
            datasets: [
              { label: 'Receitas', data: daily.map(item => item.income), backgroundColor: 'rgba(16, 185, 129, 0.7)' },
              { label: 'Despesas', data: daily.map(item => item.expense), backgroundColor: 'rgba(239, 68, 68, 0.7)' },
            ],
          }}
        />
      </section>

      <section className="card">
        <h2 className="mb-4 text-lg font-medium text-gray-900">Lançamentos recentes</h2>
        {recent.length === 0 ? <p className="py-4 text-center text-sm text-gray-600">Nenhum lançamento cadastrado.</p> : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead><tr className="text-left text-gray-600"><th className="px-3 py-2">Data</th><th className="px-3 py-2">Descrição</th><th className="px-3 py-2">Categoria</th><th className="px-3 py-2">Valor</th><th className="px-3 py-2">Status</th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                {recent.map(item => <tr key={item.id}>
                  <td className="whitespace-nowrap px-3 py-3">{new Date(item.transaction_date + 'T00:00:00').toLocaleDateString('pt-BR')}</td>
                  <td className="px-3 py-3 font-medium">{item.description}</td>
                  <td className="px-3 py-3">{item.category_id ? categoryNames.get(item.category_id) || 'Categoria' : '—'}</td>
                  <td className={`whitespace-nowrap px-3 py-3 font-medium ${item.transaction_type === 'income' ? 'text-success-700' : 'text-danger-700'}`}>{item.transaction_type === 'income' ? '+' : '−'} {money(Number(item.amount))}</td>
                  <td className="px-3 py-3">{item.status === 'paid' ? 'Pago/recebido' : item.status === 'pending' ? 'Pendente' : 'Cancelado'}</td>
                </tr>)}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <p className="text-xs text-gray-600">Os valores acima representam movimentações financeiras cadastradas. Não substituem uma DRE contábil nem incluem saldos bancários não conciliados.</p>
    </div>
  );
};

export default DashboardPage;
