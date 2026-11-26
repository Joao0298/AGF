# Política de segurança

## Status do projeto

O AGF é um MVP demonstrativo em desenvolvimento e não está aprovado para processar dados financeiros reais nem para implantação pública.

## Reportar uma vulnerabilidade

Não publique detalhes exploráveis em issues públicas. Para uma vulnerabilidade, entre em contato com os mantenedores por um canal privado associado ao repositório e inclua:

- resumo e impacto potencial;
- passos mínimos para reproduzir;
- versões/ambiente afetados;
- evidências não sensíveis e possível mitigação.

Não inclua dados pessoais, credenciais ou informações financeiras reais no relatório.

## Controles implementados

- Hash de senhas com Argon2 via pwdlib.
- JWT de sessão web em cookie HttpOnly.
- Cookie SameSite=Lax e Secure quando APP_ENV=production.
- Proteção CSRF por token separado em operações mutáveis com sessão cookie.
- Isolamento de dados por empresa derivado do usuário autenticado.
- Segredos e bancos locais excluídos do Git por regras de ignore.

## Limitações e recomendações

Os controles acima não constituem uma auditoria de segurança. Antes de qualquer uso público, implemente HTTPS obrigatório, gestão segura de segredos, rate limiting, política de recuperação de conta, observabilidade, backup/restore testado, revisão de dependências e testes de segurança independentes. Não habilite a conta demo em produção.
