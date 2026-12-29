import { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { selectAlerts, removeAlert } from '../../features/ui/uiSlice';
import {
  CheckCircleIcon,
  InformationCircleIcon,
  ExclamationTriangleIcon,
  XCircleIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';

const AlertManager = () => {
  const alerts = useSelector(selectAlerts);
  const dispatch = useDispatch();

  const handleClose = (id: string) => {
    dispatch(removeAlert(id));
  };

  // Auto-close alerts
  useEffect(() => {
    const timers = alerts
      .filter(alert => alert.autoClose !== false)
      .map(alert =>
        setTimeout(() => {
          dispatch(removeAlert(alert.id));
        }, alert.duration || 5000)
      );

    return () => timers.forEach(clearTimeout);
  }, [alerts, dispatch]);

  if (alerts.length === 0) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center px-4 py-6 pointer-events-none sm:p-6 sm:items-start sm:justify-end">
      <div className="flex flex-col space-y-4 w-full max-w-sm">
        {alerts.map((alert) => {
          // Define icon based on alert type
          let Icon;
          let bgColor;
          let textColor;
          let iconColor;

          switch (alert.type) {
            case 'success':
              Icon = CheckCircleIcon;
              bgColor = 'bg-green-50';
              textColor = 'text-green-800';
              iconColor = 'text-success-700';
              break;
            case 'info':
              Icon = InformationCircleIcon;
              bgColor = 'bg-primary-50';
              textColor = 'text-primary-800';
              iconColor = 'text-primary-400';
              break;
            case 'warning':
              Icon = ExclamationTriangleIcon;
              bgColor = 'bg-yellow-50';
              textColor = 'text-yellow-800';
              iconColor = 'text-warning-700';
              break;
            case 'error':
              Icon = XCircleIcon;
              bgColor = 'bg-red-50';
              textColor = 'text-red-800';
              iconColor = 'text-danger-700';
              break;
            default:
              Icon = InformationCircleIcon;
              bgColor = 'bg-gray-50';
              textColor = 'text-gray-800';
              iconColor = 'text-gray-600';
          }

          return (
            <div
              key={alert.id}
              className={`${bgColor} p-4 rounded-md shadow-lg pointer-events-auto ring-1 ring-black ring-opacity-5 overflow-hidden transition-all duration-300 ease-in-out`}
            >
              <div className="flex items-start">
                <div className="flex-shrink-0">
                  <Icon className={`h-5 w-5 ${iconColor}`} aria-hidden="true" />
                </div>
                <div className="ml-3 w-0 flex-1 pt-0.5">
                  <p className={`text-sm font-medium ${textColor}`}>{alert.message}</p>
                </div>
                <div className="ml-4 flex-shrink-0 flex">
                  <button
                    type="button"
                    className={`bg-transparent rounded-md inline-flex ${textColor} hover:text-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500`}
                    onClick={() => handleClose(alert.id)}
                  >
                    <span className="sr-only">Fechar</span>
                    <XMarkIcon className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default AlertManager;