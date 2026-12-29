import { Outlet } from 'react-router-dom';

const AuthLayout = () => {
  return (
    <div className="flex min-h-screen bg-gradient-to-br from-primary-50 to-primary-100">
      <div className="flex flex-1 flex-col justify-center px-4 py-12 sm:px-6 lg:flex-none lg:px-20 xl:px-24">
        <div className="mx-auto w-full max-w-sm lg:w-96">
          <div className="mb-10">
            <h2 className="mt-6 text-3xl font-bold tracking-tight text-gray-900">
              Financial Management
            </h2>
            <p className="mt-2 text-sm text-gray-600">
              Controle financeiro completo para sua empresa
            </p>
          </div>
          <Outlet />
        </div>
      </div>

      <div className="relative hidden w-0 flex-1 lg:block">
        <div className="absolute inset-0 h-full w-full bg-primary-600">
          <div className="absolute inset-0 bg-opacity-20 backdrop-blur-sm">
            <div className="flex h-full items-center justify-center">
              <div className="px-8 text-center text-white">
                <h1 className="text-4xl font-bold">Gestão Financeira Inteligente</h1>
                <p className="mt-4 text-xl">
                  Visualize DRE, controle seu fluxo de caixa e tome decisões baseadas em dados.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;