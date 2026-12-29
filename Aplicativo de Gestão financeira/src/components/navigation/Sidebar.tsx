import { Link, useLocation } from 'react-router-dom';
import {
  HomeIcon,
  ChartBarIcon,
  CurrencyDollarIcon,
  Cog6ToothIcon,
  UserIcon,
  ArrowLeftOnRectangleIcon,
} from '@heroicons/react/24/outline';
import { useDispatch } from 'react-redux';
import { logout } from '../../features/auth/authSlice';
import { AppDispatch } from '../../store';

interface SidebarProps {
  open: boolean;
  onToggle: () => void;
}

const Sidebar = ({ open }: SidebarProps) => {
  const location = useLocation();
  const dispatch = useDispatch<AppDispatch>();

  const handleLogout = () => {
    dispatch(logout());
  };

  const navigation = [
    { name: 'Dashboard', href: '/dashboard', icon: HomeIcon },
    { name: 'DRE', href: '/dre', icon: ChartBarIcon },
    { name: 'Fluxo de Caixa', href: '/cashflow', icon: CurrencyDollarIcon },
    { name: 'Configurações', href: '/settings', icon: Cog6ToothIcon },
  ];

  return (
    <div
      className={`fixed inset-y-0 left-0 z-20 flex w-64 flex-col bg-white transition-all duration-300 md:relative ${
        open ? 'translate-x-0' : '-translate-x-full md:translate-x-0 md:w-16'
      }`}
    >
      <div className="flex flex-shrink-0 items-center justify-between border-b px-4 py-4">
        <Link to="/dashboard" className="flex items-center">
          {open ? (
            <span className="text-xl font-semibold text-gray-900">FinanceApp</span>
          ) : (
            <span className="text-xl font-semibold text-primary-600">F</span>
          )}
        </Link>
      </div>

      <div className="flex flex-1 flex-col overflow-y-auto pt-5 pb-4">
        <nav className="mt-5 flex-1 space-y-1 px-2">
          {navigation.map((item) => {
            const isActive = location.pathname === item.href;
            return (
              <Link
                key={item.name}
                to={item.href}
                className={`group flex items-center rounded-md px-2 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-primary-50 text-primary-600'
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                }`}
              >
                <item.icon
                  className={`mr-3 h-6 w-6 flex-shrink-0 ${
                    isActive ? 'text-primary-600' : 'text-gray-600 group-hover:text-gray-600'
                  }`}
                  aria-hidden="true"
                />
                {open && <span>{item.name}</span>}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="flex flex-shrink-0 border-t border-gray-200 p-4">
        <Link
          to="/settings"
          className="group block w-full flex-shrink-0"
        >
          <div className="flex items-center">
            <div>
              <UserIcon className="inline-block h-9 w-9 rounded-full text-gray-600" />
            </div>
            {open && (
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-700 group-hover:text-gray-900">
                  Meu Perfil
                </p>
              </div>
            )}
          </div>
        </Link>
      </div>

      <div className="border-t border-gray-200 px-4 py-4">
        <button
          onClick={handleLogout}
          className="flex w-full items-center rounded-md px-2 py-2 text-sm font-medium text-danger-700 hover:bg-red-50"
        >
          <ArrowLeftOnRectangleIcon className="mr-3 h-6 w-6" />
          {open && <span>Sair</span>}
        </button>
      </div>
    </div>
  );
};

export default Sidebar;