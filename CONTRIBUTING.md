# Contribuindo com o AGF

Obrigado pelo interesse em contribuir.

## Fluxo recomendado

1. Abra uma issue descrevendo contexto, comportamento esperado e critérios de aceite.
2. Crie uma branch a partir de `main` com nome curto, por exemplo `feat/dre-filters` ou `fix/session-csrf`.
3. Faça alterações pequenas e focadas.
4. Atualize ou adicione testes para cada comportamento alterado.
5. Execute as verificações locais antes de abrir o pull request.
6. Descreva as mudanças, riscos, testes executados e limitações conhecidas no pull request.

## Verificações locais

Frontend:

```powershell
npm ci
npm run lint
npx tsc --noEmit
npm test -- --run
npm run build
```

Backend:

```powershell
python -m pytest -q
python -m alembic check
```

## Regras importantes

- Nunca inclua arquivos `.env`, tokens, senhas, bancos locais, `.venv`, `node_modules` ou `dist`.
- Não remova nem reescreva migrações já aplicadas; crie uma nova migração.
- Toda consulta ou mutação multiempresa deve derivar o tenant do usuário autenticado.
- Use tipos decimais para valores monetários.
- Não use `eval()` para interpretar fórmulas.
- Não declare uma funcionalidade concluída sem testes e documentação correspondentes.
- Não faça commit direto na `main`; use pull requests.

## Escopo do projeto

O AGF é um MVP demonstrativo em desenvolvimento. Consulte as limitações no README antes de propor alterações que envolvam dados reais ou implantação pública.
