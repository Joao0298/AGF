# Arquitetura do AGF

## Visão em camadas

```mermaid
flowchart TD
    Browser[React + TypeScript]
    Vite[Vite dev server / reverse proxy]
    API[FastAPI REST API]
    Auth[Cookie HttpOnly + CSRF]
    Tenant[Autorização e escopo da empresa]
    Services[Serviços financeiros e DRE]
    ORM[SQLAlchemy ORM]
    DB[(SQLite local / PostgreSQL)]
    Migrations[Alembic migrations]

    Browser --> Vite
    Vite --> API
    Browser --> Auth
    Auth --> API
    API --> Tenant
    Tenant --> Services
    Services --> ORM
    ORM --> DB
    Migrations --> DB
```

## Limites de responsabilidade

- **Frontend:** apresentação, formulários, navegação, estado de interface e chamadas HTTP.
- **API:** validação de payloads, autenticação, autorização, regras financeiras e respostas.
- **Tenant scope:** a empresa é carregada a partir do usuário autenticado no banco; identificadores enviados pelo navegador não definem o tenant.
- **Persistência:** SQLAlchemy mapeia os modelos; Alembic mantém o histórico de schema.
- **Banco:** SQLite é usado em desenvolvimento/testes; PostgreSQL 16 é a opção prevista para execução com Docker Compose.

## Sessão web

O login/cadastro emite o cookie agf_session como HttpOnly e agf_csrf como cookie separado. O frontend não recebe o JWT no corpo da resposta e envia o valor CSRF no cabeçalho X-CSRF-Token em requisições mutáveis. Em produção, o cookie de sessão é Secure; HTTPS e configuração adequada do proxy são pré-requisitos.

A API também mantém autenticação Bearer para integrações não-browser. Esse caminho não substitui a sessão cookie usada pelo frontend.

## Cálculo DRE

- INPUT: valor informado para uma competência mensal.
- CALCULATED_SUM: soma dos filhos diretos.
- CALCULATED_FORMULA: expressão aritmética validada por parser AST com operadores permitidos; não executa código Python.
- Indicadores gerenciais são derivados das contas INPUT classificadas.
- Valores monetários usam Decimal/NUMERIC, não float.

## Decisões e limites atuais

- Migrações Alembic são a fonte oficial de schema; a API não cria tabelas automaticamente.
- Transferências entre contas aguardam implementação atômica.
- PostgreSQL, testes E2E completos e revisão independente de segurança continuam pendentes.
- Esta arquitetura descreve o MVP demonstrativo, não uma arquitetura certificada para produção.
