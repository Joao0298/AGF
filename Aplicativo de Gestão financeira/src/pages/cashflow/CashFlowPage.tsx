import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  createAccount,
  createCategory,
  createTransaction,
  FinanceAccount,
  FinanceCategory,
  FinanceTransaction,
  listAccounts,
  listCategories,
  listTransactions,
  updateTransactionStatus,
} from '../../features/cashflow/financeService';

const currency = (value: string | number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value));

const today = () => new Date().toISOString().slice(0, 10);

export default function CashFlowPage() {
  const [categories, setCategories] = useState<FinanceCategory[]>([]);
  const [accounts, setAccounts] = useState<FinanceAccount[]>([]);
  const [transactions, setTransactions] = useState<FinanceTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [description, setDescription] = useState('');
  const [type, setType] = useState<'income' | 'expense'>('income');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today());
  const [categoryId, setCategoryId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [status, setStatus] = useState<'pending' | 'paid'>('pending');

  const [categoryName, setCategoryName] = useState('');
  const [categoryType, setCategoryType] = useState<'income' | 'expense'>('income');
  const [accountName, setAccountName] = useState('');
  const [accountType, setAccountType] = useState<FinanceAccount['account_type']>('checking');
  const [bankName, setBankName] = useState('');
  const [openingBalance, setOpeningBalance] = useState('0');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [categoryData, accountData, transactionData] = await Promise.all([
        listCategories(),
        listAccounts(),
        listTransactions(),
      ]);
      setCategories(categoryData);
      setAccounts(accountData);
      setTransactions(transactionData);
    } catch (err: unknown) {
      if (typeof err === 'object' && err !== null && 'response' in err) {
        const response = (err as { response?: { status?: number; data?: { detail?: string } } }).response;
        setError(response?.status === 401
          ? 'Sua sessão expirou. Entre novamente para acessar os dados financeiros.'
          : response?.data?.detail || 'Não foi possível carregar os dados financeiros.');
      } else {
        setError('Não foi possível conectar à API financeira. Verifique se o backend está ativo.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const handleTransaction = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true); setError(''); setNotice('');
    try {
      await createTransaction({
        description: description.trim(),
        transaction_type: type,
        amount: Number(amount),
        transaction_date: date,
        status,
        category_id: categoryId || null,
        financial_account_id: accountId || null,
      });
      setDescription(''); setAmount(''); setCategoryId('');
      setNotice('Lançamento salvo com sucesso.');
      await refresh();
    } catch (err: unknown) {
      const response = (err as { response?: { data?: { detail?: string } } })?.response;
      setError(response?.data?.detail || 'Não foi possível salvar o lançamento.');
    } finally { setSaving(false); }
  };

  const handleCategory = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setError(''); setNotice('');
    try {
      await createCategory({ name: categoryName.trim(), category_type: categoryType });
      setCategoryName(''); setNotice('Categoria cadastrada.'); await refresh();
    } catch (err: unknown) {
      const response = (err as { response?: { data?: { detail?: string } } })?.response;
      setError(response?.data?.detail || 'Não foi possível cadastrar a categoria.');
    } finally { setSaving(false); }
  };

  const handleAccount = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setError(''); setNotice('');
    try {
      await createAccount({
        name: accountName.trim(), account_type: accountType,
        bank_name: bankName.trim() || undefined, opening_balance: Number(openingBalance),
      });
      setAccountName(''); setBankName(''); setOpeningBalance('0');
      setNotice('Conta financeira cadastrada.'); await refresh();
    } catch (err: unknown) {
      const response = (err as { response?: { data?: { detail?: string } } })?.response;
      setError(response?.data?.detail || 'Não foi possível cadastrar a conta.');
    } finally { setSaving(false); }
  };

  const handleStatus = async (transaction: FinanceTransaction) => {
    try {
      await updateTransactionStatus(transaction.id, transaction.status === 'paid' ? 'pending' : 'paid');
      await refresh();
    } catch {
      setError('Não foi possível atualizar o status do lançamento.');
    }
  };

  const activeCategories = categories.filter(item => item.is_active && item.category_type === type);
  const activeAccounts = accounts.filter(item => item.is_active);
  const totalIncome = transactions.filter(item => item.transaction_type === 'income' && item.status === 'paid')
    .reduce((sum, item) => sum + Number(item.amount), 0);
  const totalExpense = transactions.filter(item => item.transaction_type === 'expense' && item.status === 'paid')
    .reduce((sum, item) => sum + Number(item.amount), 0);

  if (loading) return <div className="flex h-64 items-center justify-center text-gray-600">Carregando dados financeiros da empresa...</div>;

  return (
    <div className="animate-fade-in space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-gray-900">Fluxo de Caixa</h1>
        <p className="mt-1 text-sm text-gray-600">Lançamentos reais vinculados à empresa autenticada</p>
      </header>

      {error && <div role="alert" className="rounded-md bg-red-50 p-4 text-sm text-red-800">{error}</div>}
      {notice && <div role="status" className="rounded-md bg-green-50 p-4 text-sm text-green-800">{notice}</div>}

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="metric-card"><p className="metric-title">Receitas pagas</p><p className="metric-value text-success-700">{currency(totalIncome)}</p></div>
        <div className="metric-card"><p className="metric-title">Despesas pagas</p><p className="metric-value text-danger-700">{currency(totalExpense)}</p></div>
        <div className="metric-card"><p className="metric-title">Saldo líquido realizado</p><p className="metric-value">{currency(totalIncome - totalExpense)}</p></div>
      </section>

      <section className="card">
        <h2 className="mb-4 text-lg font-semibold">Novo lançamento</h2>
        <form onSubmit={handleTransaction} className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm">Tipo
            <select className="form-input mt-1 w-full" value={type} onChange={e => { setType(e.target.value as 'income' | 'expense'); setCategoryId(''); }}>
              <option value="income">Receita</option><option value="expense">Despesa</option>
            </select>
          </label>
          <label className="text-sm">Descrição
            <input required minLength={2} className="form-input mt-1 w-full" value={description} onChange={e => setDescription(e.target.value)} />
          </label>
          <label className="text-sm">Valor (R$)
            <input required type="number" min="0.01" step="0.01" className="form-input mt-1 w-full" value={amount} onChange={e => setAmount(e.target.value)} />
          </label>
          <label className="text-sm">Data
            <input required type="date" className="form-input mt-1 w-full" value={date} onChange={e => setDate(e.target.value)} />
          </label>
          <label className="text-sm">Categoria
            <select className="form-input mt-1 w-full" value={categoryId} onChange={e => setCategoryId(e.target.value)}>
              <option value="">Sem categoria</option>
              {activeCategories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="text-sm">Conta financeira
            <select className="form-input mt-1 w-full" value={accountId} onChange={e => setAccountId(e.target.value)}>
              <option value="">Sem conta</option>
              {activeAccounts.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="text-sm">Situação inicial
            <select className="form-input mt-1 w-full" value={status} onChange={e => setStatus(e.target.value as 'pending' | 'paid')}>
              <option value="pending">Pendente</option><option value="paid">Pago/recebido</option>
            </select>
          </label>
          <div className="flex items-end"><button disabled={saving} className="btn btn-primary w-full disabled:opacity-50">{saving ? 'Salvando...' : 'Salvar lançamento'}</button></div>
        </form>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-4 text-lg font-semibold">Categorias</h2>
          <form onSubmit={handleCategory} className="mb-4 flex flex-wrap gap-2">
            <input required minLength={2} aria-label="Nome da categoria" placeholder="Nova categoria" className="form-input min-w-0 flex-1" value={categoryName} onChange={e => setCategoryName(e.target.value)} />
            <select aria-label="Tipo da categoria" className="form-input" value={categoryType} onChange={e => setCategoryType(e.target.value as 'income' | 'expense')}>
              <option value="income">Receita</option><option value="expense">Despesa</option>
            </select>
            <button disabled={saving} className="btn btn-secondary">Adicionar</button>
          </form>
          <ul className="divide-y divide-gray-100">{categories.map(item => <li key={item.id} className="flex justify-between py-2 text-sm"><span>{item.name}</span><span className="text-gray-600">{item.category_type === 'income' ? 'Receita' : 'Despesa'}{!item.is_active ? ' · Inativa' : ''}</span></li>)}</ul>
          {categories.length === 0 && <p className="text-sm text-gray-600">Nenhuma categoria cadastrada.</p>}
        </section>

        <section className="card">
          <h2 className="mb-4 text-lg font-semibold">Contas financeiras</h2>
          <form onSubmit={handleAccount} className="mb-4 grid gap-2 sm:grid-cols-2">
            <input required minLength={2} aria-label="Nome da conta" placeholder="Nome da conta" className="form-input" value={accountName} onChange={e => setAccountName(e.target.value)} />
            <select aria-label="Tipo de conta" className="form-input" value={accountType} onChange={e => setAccountType(e.target.value as FinanceAccount['account_type'])}>
              <option value="checking">Corrente</option><option value="cash">Caixa</option><option value="savings">Poupança</option><option value="investment">Investimento</option><option value="other">Outra</option>
            </select>
            <input aria-label="Banco" placeholder="Banco (opcional)" className="form-input" value={bankName} onChange={e => setBankName(e.target.value)} />
            <input aria-label="Saldo inicial" type="number" min="0" step="0.01" className="form-input" value={openingBalance} onChange={e => setOpeningBalance(e.target.value)} />
            <button disabled={saving} className="btn btn-secondary sm:col-span-2">Adicionar conta</button>
          </form>
          <ul className="divide-y divide-gray-100">{accounts.map(item => <li key={item.id} className="flex justify-between py-2 text-sm"><span>{item.name}{item.bank_name ? ` · ${item.bank_name}` : ''}</span><span className="text-gray-600">{currency(item.opening_balance)}</span></li>)}</ul>
          {accounts.length === 0 && <p className="text-sm text-gray-600">Nenhuma conta cadastrada.</p>}
        </section>
      </div>

      <section className="card">
        <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Lançamentos da empresa</h2><button onClick={() => void refresh()} className="btn btn-secondary">Atualizar</button></div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead><tr className="text-left text-gray-600"><th className="px-3 py-2">Data</th><th className="px-3 py-2">Descrição</th><th className="px-3 py-2">Tipo</th><th className="px-3 py-2">Valor</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Ação</th></tr></thead>
            <tbody className="divide-y divide-gray-100">
              {transactions.map(item => <tr key={item.id}>
                <td className="whitespace-nowrap px-3 py-3">{new Date(`${item.transaction_date}T00:00:00`).toLocaleDateString('pt-BR')}</td>
                <td className="px-3 py-3 font-medium">{item.description}</td>
                <td className="px-3 py-3">{item.transaction_type === 'income' ? 'Receita' : 'Despesa'}</td>
                <td className={`whitespace-nowrap px-3 py-3 font-medium ${item.transaction_type === 'income' ? 'text-success-700' : 'text-danger-700'}`}>{currency(item.amount)}</td>
                <td className="px-3 py-3">{item.status === 'paid' ? 'Pago/recebido' : item.status === 'pending' ? 'Pendente' : 'Cancelado'}</td>
                <td className="px-3 py-3">{item.status !== 'cancelled' && <button onClick={() => void handleStatus(item)} className="text-primary-700 underline">{item.status === 'paid' ? 'Marcar pendente' : 'Marcar pago'}</button>}</td>
              </tr>)}
            </tbody>
          </table>
        </div>
        {transactions.length === 0 && <p className="py-6 text-center text-sm text-gray-600">Ainda não há lançamentos. Cadastre o primeiro acima.</p>}
      </section>
    </div>
  );
}
