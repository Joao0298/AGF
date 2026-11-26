# AGF Backend

API REST em FastAPI para gestão financeira multiempresa, com SQLAlchemy, Alembic e autenticação por sessão.

## Requisitos

- Python 3.13 recomendado.
- SQLite para desenvolvimento e testes.
- PostgreSQL 16 opcional para integração local via Docker Compose.

## Desenvolvimento com SQLite

Na pasta `backend`:

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
$env:APP_ENV = "development"
$env:DATABASE_URL = "sqlite:///./agf.db"
$env:ENABLE_DEMO_ACCOUNT = "true"
python -m alembic upgrade head
uvicorn app.main:app --reload --host 127.0.0.1 --port 5000
```

A API estará em `http://127.0.0.1:5000`; Swagger em `/docs`; health check em `/api/health`. O banco SQLite local é ignorado pelo Git.

### Conta de demonstração

Com `APP_ENV=development` e `ENABLE_DEMO_ACCOUNT=true`:

- E-mail: `demo@example.com`
- Senha: `Demo12345678!`

Não habilite a conta demonstrativa em ambientes compartilhados ou de produção.

## PostgreSQL com Docker Compose

1. Inicie o Docker Desktop e aguarde o daemon ficar disponível.
2. Copie `.env.example` para `.env` e defina uma senha local exclusiva. A mesma senha deve estar em `POSTGRES_PASSWORD` e na URL `DATABASE_URL`.
3. Inicie o banco:

```powershell
Copy-Item .env.example .env
notepad .env
docker compose up -d postgres
docker compose ps
```

4. Aplique as migrações e inicie a API:

```powershell
python -m alembic upgrade head
uvicorn app.main:app --reload --host 127.0.0.1 --port 5000
```

O serviço usa PostgreSQL 16 e volume persistente `agf_postgres_data`. O Compose exige `POSTGRES_PASSWORD`; não há senha padrão embutida. Nunca publique o arquivo `.env`.

## Configuração de produção

A validação de configuração exige:

- `APP_ENV=production`.
- `JWT_SECRET_KEY` aleatório, exclusivo e com pelo menos 32 caracteres.
- `DATABASE_URL` apontando para PostgreSQL.
- `ENABLE_DEMO_ACCOUNT=false`.
- `ACCESS_TOKEN_EXPIRE_MINUTES` entre 1 e 60.
- HTTPS no proxy/servidor para que o cookie de sessão seja emitido com `Secure`.

A configuração acima é uma validação mínima, não substitui hardening do servidor, gestão de segredos, backups, monitoramento, rate limiting e revisão de segurança.

## Autenticação e proteção CSRF

- `POST /api/auth/register` e `POST /api/auth/login` retornam os dados do usuário e definem os cookies `agf_session` e `agf_csrf`.
- `agf_session` contém o JWT em cookie `HttpOnly`, `SameSite=Lax`; usa `Secure` em produção.
- `agf_csrf` é legível pelo frontend e deve ser enviado no cabeçalho `X-CSRF-Token` em operações mutáveis autenticadas por cookie.
- `POST /api/auth/logout` invalida os cookies no navegador e exige CSRF quando chamado com sessão cookie.
- `GET /api/auth/me` retorna o usuário autenticado; `GET /api/auth/company` retorna a empresa associada.
- O backend ainda aceita `Authorization: Bearer <token>` para integrações e clientes não-browser.

O frontend usa o proxy Vite `/api` em desenvolvimento e envia credenciais automaticamente. Em produção, publique frontend e API sob a mesma origem/site ou configure cuidadosamente CORS, cookies e CSRF no proxy reverso.

## Modelo de dados

- `companies` e `users`: empresas e usuários autenticados.
- `chart_of_accounts`: plano de contas por empresa.
- `financial_categories`: categorias de receitas e despesas.
- `financial_accounts`: contas financeiras.
- `financial_transactions`: movimentações financeiras com valores decimais.
- `dre_models` e `dre_accounts`: modelos de DRE e linhas hierárquicas.
- `dre_account_values`: valores manuais por conta e competência mensal.

Valores monetários usam `NUMERIC(14,2)`; não use ponto flutuante em cálculos financeiros.

## Endpoints financeiros

Todas as rotas exigem autenticação e derivam o tenant do usuário autenticado.

- `GET/POST /api/finance/categories`; `PATCH/DELETE /api/finance/categories/{id}`.
- `GET/POST /api/finance/accounts`; `PATCH/DELETE /api/finance/accounts/{id}`.
- `GET/POST /api/finance/transactions`, com filtros de tipo, status e período.
- `PATCH /api/finance/transactions/{id}/status`.

Referências de categoria, conta financeira e plano contábil são validadas dentro da mesma empresa. Exclusões de categorias e contas são lógicas.

## DRE e indicadores

Rotas principais sob `/api/dre`:

- `GET/POST /models`: listar e criar modelos.
- `GET/PATCH/DELETE /models/{model_id}`: consultar, atualizar e desativar modelos.
- `GET/POST /models/{model_id}/accounts`: listar e criar linhas hierárquicas.
- `PATCH/DELETE /accounts/{account_id}`: atualizar e desativar linhas.
- `PUT /models/{model_id}/accounts/{account_id}/values/{period}`: gravar valor de entrada para competência `AAAA-MM`.
- `GET /models/{model_id}/calculate/{period}`: calcular a competência.
- `GET /models/{model_id}/compare/{previous_period}/{current_period}`: comparar períodos.
- `GET /models/{model_id}/export/{period}.xlsx`: exportar XLSX.
- `GET /models/{model_id}/indicators/{period}`: indicadores e tendência mensal de 12 meses.

Linhas podem ser `INPUT`, `CALCULATED_SUM` ou `CALCULATED_FORMULA`. Fórmulas aceitam referências por código entre chaves e operadores aritméticos; são analisadas por uma lista de permissões AST, sem `eval()`. Ciclos, códigos inexistentes e fórmulas inválidas são rejeitados. As classificações gerenciais de contas de entrada incluem receita, deduções, custos, despesas e impostos.

## Migrações

O histórico de schema está em `migrations/versions`:

```powershell
python -m alembic upgrade head
python -m alembic current
python -m alembic check
```

Revise migrações geradas antes de aplicá-las. Não use `create_all` como substituto de migrações em produção.

## Testes

```powershell
python -m pytest -q
```

Os testes usam SQLite isolado e cobrem autenticação, cookies/CSRF, isolamento multiempresa, APIs financeiras e cálculo DRE. A validação PostgreSQL real permanece pendente até o Docker Desktop estar ativo.

## Limitações

Transferências entre contas ainda não são expostas pela API; exigem operação atômica de duas pernas e validação de saldo. Edição integral/exclusão de movimentações, conciliação bancária, importações e relatórios contábeis completos permanecem no backlog. Esta versão não é pronta para produção.
