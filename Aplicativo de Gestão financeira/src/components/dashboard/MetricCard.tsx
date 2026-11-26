import { ArrowDownIcon, ArrowUpIcon } from '@heroicons/react/24/solid';

interface MetricCardProps {
  title: string;
  value: number;
  trend?: number;
  isCurrency?: boolean;
  isPercentage?: boolean;
}

const MetricCard = ({ title, value, trend, isCurrency, isPercentage }: MetricCardProps) => {
  const formatValue = () => {
    if (isCurrency) {
      return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL',
      }).format(value);
    }

    if (isPercentage) {
      return `${value.toFixed(1)}%`;
    }

    return value.toLocaleString('pt-BR');
  };

  return (
    <div className="metric-card animate-slide-up">
      <p className="metric-title">{title}</p>
      <p className="metric-value">{formatValue()}</p>

      {trend !== undefined && (
        <div className={trend >= 0 ? 'metric-trend-up' : 'metric-trend-down'}>
          {trend >= 0 ? (
            <ArrowUpIcon className="mr-1 h-4 w-4" />
          ) : (
            <ArrowDownIcon className="mr-1 h-4 w-4" />
          )}
          <span>{Math.abs(trend).toFixed(1)}%</span>
          <span className="ml-1 text-gray-500">vs mês anterior</span>
        </div>
      )}
    </div>
  );
};

export default MetricCard;