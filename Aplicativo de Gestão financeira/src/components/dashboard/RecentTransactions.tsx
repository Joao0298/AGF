import { useSelector } from 'react-redux';
import { format } from 'date-fns';
import { pt } from 'date-fns/locale';
import { selectCashflow } from '../../features/cashflow/cashflowSlice';
import { Transaction } from '../../features/cashflow/types';

const RecentTransactions = () => {
  const { transactions } = useSelector(selectCashflow);
  const recentTransactions: Transaction[] = [...transactions]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 5);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value);
  };

  const getCategoryLabel = (category: string) => {
    const categories: Record<string, string> = {
      sales: 'Vendas',
      services: 'Serviços',
      suppliers: 'Fornecedores',
      payroll: 'Folha de Pagamento',
      rent: 'Aluguel',
      taxes: 'Impostos',
      others: 'Outros',
    };

    return categories[category] || category;
  };

  if (recentTransactions.length === 0) {
    return (
      <div className="py-4 text-center text-gray-600">
        Nenhuma transação recente para exibir.
      </div>
    );
  }

  return (
    <div className="table-container overflow-hidden">
      <table className="table min-w-full divide-y divide-gray-300">
        <thead className="table-header">
          <tr>
            <th scope="col" className="table-header-cell">Data</th>
            <th scope="col" className="table-header-cell">Descrição</th>
            <th scope="col" className="table-header-cell">Categoria</th>
            <th scope="col" className="table-header-cell">Valor</th>
            <th scope="col" className="table-header-cell">Status</th>
          </tr>
        </thead>
        <tbody className="table-body">
          {recentTransactions.map((transaction) => (
            <tr key={transaction.id} className="table-row">
              <td className="table-cell">
                {format(new Date(transaction.date), 'dd MMM yyyy', { locale: pt })}
              </td>
              <td className="table-cell font-medium text-gray-900">
                {transaction.description}
              </td>
              <td className="table-cell">
                <span className="inline-flex rounded-full bg-primary-100 px-2 text-xs font-semibold leading-5 text-primary-800">
                  {getCategoryLabel(transaction.category)}
                </span>
              </td>
              <td className={`table-cell font-medium ${
                transaction.type === 'income' ? 'text-success-700' : 'text-danger-700'
              }`}>
                {transaction.type === 'income' ? '+' : '-'} {formatCurrency(transaction.amount)}
              </td>
              <td className="table-cell">
                <span className={`inline-flex rounded-full px-2 text-xs font-semibold leading-5 ${
                  transaction.status === 'confirmed'
                    ? 'bg-green-100 text-green-800'
                    : transaction.status === 'pending'
                      ? 'bg-yellow-100 text-yellow-800'
                      : 'bg-red-100 text-red-800'
                }`}>
                  {transaction.status === 'confirmed'
                    ? 'Confirmado'
                    : transaction.status === 'pending'
                      ? 'Pendente'
                      : 'Cancelado'}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default RecentTransactions;