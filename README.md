# AGF — Aplicação de Gestão Financeira

Aplicação web demonstrativa de gestão financeira empresarial, com dashboard, fluxo de caixa e DRE gerencial configurável. O projeto combina uma interface React/TypeScript com uma API FastAPI, persistência SQLAlchemy e migrações Alembic.

> **Status:** MVP demonstrativo em desenvolvimento. A aplicação possui fluxos funcionais e testes automatizados, mas ainda não deve ser usada para processar dados financeiros reais nem considerada pronta para produção.

## Visão geral

- **Frontend:** React 18, TypeScript, Vite, Redux Toolkit e Tailwind CSS.
- **Backend:** Python 3.13, FastAPI, Pydantic e SQLAlchemy.
- **Banco:** SQLite para desenvolvimento/testes; PostgreSQL 16 disponível via Docker Compose.
- **Autenticação:** sessão JWT em cookie HttpOnly, proteção CSRF e isolamento por empresa.
- **DRE:** estrutura hierárquica, valores mensais, fórmulas aritméticas seguras, comparação de períodos, indicadores e exportação XLSX.
- **Qualidade:** ESLint, TypeScript, Vitest, pytest, Alembic e GitHub Actions.

## Estrutura do repositório

```text
AGF/
├── .github/workflows/ci.yml
├── Aplicativo de Gestão financeira/
│   ├── src/                 # aplicação React
│   ├── backend/
│   │   ├── app/             # API, modelos, autenticação e regras
│   │   ├── migrations/      # histórico Alembic
│   │   ├── tests/           # testes automatizados
│   │   └── compose.yaml     # PostgreSQL local
│   ├── doc/                 # documentos de requisitos e arquitetura
│   ├── package.json
│   └── package-lock.json
├── .gitignore
└── README.md
```

## Requisitos

- Node.js **22.12 ou superior e inferior a 25**.
- Python **3.13** recomendado.
- Git.
- PostgreSQL/Docker Desktop apenas se quiser validar o banco PostgreSQL; SQLite é suficiente para executar a demonstração local.

## Executar localmente — SQLite

### 1. Backend

Abra um terminal PowerShell:

```powershell
cd ".\Aplicativo de Gestão financeira\backend"
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
$env:APP_ENV = "development"
$env:DATABASE_URL = "sqlite:///./agf.db"
$env:ENABLE_DEMO_ACCOUNT = "true"
python -m alembic upgrade head
uvicorn app.main:app --reload --host 127.0.0.1 --port 5000
```

A API estará em `http://127.0.0.1:5000` e a documentação interativa em `http://127.0.0.1:5000/docs`.

### 2. Frontend

Em outro terminal:

```powershell
cd ".\Aplicativo de Gestão financeira"
npm ci
npm run dev
```

A interface estará em `http://127.0.0.1:3000`. O Vite encaminha as chamadas `/api` para o backend local na porta 5000.

### Conta demonstrativa

Quando `APP_ENV=development` e `ENABLE_DEMO_ACCOUNT=true`, a API cria dados de demonstração:

- E-mail: `demo@example.com`
- Senha: `Demo12345678!`

Essa conta é exclusivamente para desenvolvimento. Desative-a em qualquer ambiente compartilhado.

## Principais módulos

| Módulo | Funcionalidades |
|---|---|
| Dashboard | Visão geral financeira |
| Fluxo de caixa | Categorias, contas e movimentações financeiras |
| DRE gerencial | Modelos, contas hierárquicas, entradas mensais e cálculo |
| Comparação | Variação nominal e percentual entre competências |
| Indicadores | Receita, custos, despesas, resultados e margens |
| Exportação | XLSX e impressão/salvamento em PDF pelo navegador |

## Segurança e isolamento

- O JWT da sessão web é emitido em cookie `HttpOnly`; o navegador não o lê via JavaScript nem o recebe no corpo JSON de login/cadastro.
- O cookie de sessão usa `SameSite=Lax`; em `APP_ENV=production`, também usa `Secure`.
- Operações mutáveis autenticadas por cookie exigem o cabeçalho CSRF correspondente ao cookie CSRF.
- O backend deriva a empresa do usuário autenticado no banco; não confia em `company_id` enviado pelo cliente ou na claim de tenant do JWT.
- Autenticação Bearer permanece disponível para integrações e testes automatizados.
- Arquivos `.env`, bancos locais, ambientes virtuais, dependências instaladas e artefatos de build são ignorados pelo Git.

Antes de qualquer implantação pública, ainda são necessários revisão de segurança independente, HTTPS, configuração de domínio/origem, gestão de segredos, política de backup e testes de integração no ambiente de destino.

## Verificações de qualidade

Frontend (na pasta da aplicação):

```powershell
npm ci
npm run lint
npx tsc --noEmit
npm test -- --run
npm run build
```

Backend (na pasta `backend`, com o ambiente virtual ativo):

```powershell
python -m pytest -q
python -m alembic check
```

O workflow `.github/workflows/ci.yml` executa essas verificações no GitHub Actions em pushes e pull requests para `main`.

## PostgreSQL local (opcional)

Consulte [backend/README.md](Aplicativo%20de%20Gest%C3%A3o%20financeira/backend/README.md) para configurar o arquivo `.env`, iniciar o PostgreSQL 16 com Docker Compose e aplicar as migrações. O PostgreSQL ainda precisa de validação integrada neste ambiente de desenvolvimento.

## Limitações conhecidas

- PostgreSQL não foi iniciado nem validado neste computador porque o Docker Desktop/daemon não estava ativo.
- O fluxo de DRE foi coberto por testes de backend; a validação visual ponta a ponta de todas as operações da interface ainda é limitada.
- Transferências financeiras entre contas, conciliação bancária, importações e relatórios contábeis completos permanecem no backlog.
- O bundle JavaScript principal ultrapassa 500 KB minificados; a divisão de código pode melhorar o carregamento.
- O projeto não possui ainda uma suíte E2E completa nem uma revisão independente de segurança.

## Arquitetura e contribuição

Consulte [docs/architecture.md](docs/architecture.md) para a visão de arquitetura. Leia [CONTRIBUTING.md](CONTRIBUTING.md) antes de propor alterações. Vulnerabilidades devem ser reportadas conforme [SECURITY.md](SECURITY.md).
