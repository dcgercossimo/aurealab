# Memória do projeto Aurea-Lab

Esta memória é um resumo mantido pelo agente. Antes de cada tarefa, confira a branch, o estado do Git e o código relevante; consulte o histórico completo quando necessário. Não registre credenciais, tokens ou dados pessoais.

## Estado inicial — 2026-11-27

- Branch de trabalho: `memoria-persistente`, criada a partir de `main` no commit `31583b8`, que correspondia a `origin/main` na criação. O projeto é um treinamento do curso.dev.
- A tag `snapshot-2026-11-27` aponta para `767acb3`, na branch `authorization`, e preserva uma versão posterior à base desta branch. Nela existem mudanças de ativação de usuários e permissões que não fazem parte da base analisada aqui. Consulte o histórico ou o código dessa branch antes de reimplementar essas funcionalidades.
- `.vscode/settings.json` já existia no diretório de trabalho; foi preservado e é ignorado pelo Git e pelo Prettier.

## Arquitetura e funcionalidades existentes na base

- Aplicação Next.js 15.5.29 com Pages Router, React 18.3.1 e SWR. `pages/index.js` contém a página inicial; `/status` atualiza a situação do banco a cada dois segundos.
- `pages/api/v1/status/index.js`: consulta a versão, o limite e as conexões ativas do PostgreSQL.
- `pages/api/v1/migrations/index.js`: `GET` lista migrations pendentes e `POST` as executa. `models/migrator.js` usa `node-pg-migrate`, com histórico em `pgmigrations`; as duas migrations em `infra/migrations/` criam `users` e `sessions`.
- `pages/api/v1/users/`: `POST` cria usuário; `GET` e `PATCH` em `/api/v1/users/[username]` consultam e alteram usuário. `models/user.js` verifica unicidade, normaliza e-mails e usa `models/password.js` para hash bcrypt com pepper.
- `/api/v1/sessions`: `POST` autentica e cria sessão; `DELETE` expira a sessão. `GET /api/v1/user` valida e renova a sessão e retorna o usuário atual. `models/session.js` define validade de 30 dias e `infra/controller.js` configura o cookie `session_id` como HttpOnly, com `secure` em produção.
- `infra/database.js` abre conexões PostgreSQL; `infra/errors.js` e `infra/controller.js` centralizam erros. `infra/email.js` usa Nodemailer; o Compose oferece PostgreSQL 16.1 e MailCatcher local.
- `tests/integration/` contém testes de API e e-mail com Jest; `tests/orchestrator.js` prepara serviços, migrations, usuários e sessões. Os testes dependem do servidor, PostgreSQL e MailCatcher.

## Desenvolvimento e validação

- `.nvmrc` e `package.json` definem Node.js 24; os workflows de PR leem a versão de `package.json`. As dependências e scripts também estão nesse arquivo; o nome do pacote registrado é `aueralab`.
- `npm run dev` inicia serviços, executa migrations e inicia o Next.js. `npm test` inicia os serviços e o servidor de desenvolvimento para os testes; os scripts `postdev` e `posttest` param os serviços do Compose. Confira se eles são compartilhados antes de usá-los.
- **Os testes podem apagar dados:** `tests/orchestrator.js` executa `DROP SCHEMA public CASCADE` e recria o schema. Confirme que o banco configurado é exclusivo e descartável antes de executar testes de integração.
- Outras verificações disponíveis: `npm run lint:prettier:check`, `npm run lint:eslint:check` e `npm run lint:secretlint:check`. Os workflows em `.github/workflows/` executam lint, commitlint e testes nos PRs.
- `.env.development` é rastreado e utilizado pelo projeto e pelo Compose. Não copie valores para a memória nem inclua credenciais reais; valide a configuração adequada ao ambiente sem revelar segredos.

## Regras de padronização e linters

- Siga as configurações do repositório, conferindo os arquivos atuais antes de alterá-las. Execute os linters pertinentes ao concluir mudanças; os comandos gerais são `npm run lint:prettier:check`, `npm run lint:eslint:check` e `npm run lint:secretlint:check`.
- Prettier (`.prettierrc`): largura de 120 caracteres, aspas simples também em JSX, `bracketSameLine`, ponto e vírgula, vírgulas finais onde possível e finais de linha CRLF. O EditorConfig exige indentação de dois espaços, CRLF, newline final e remoção de espaços no fim das linhas. `.prettierignore` exclui artefatos do Next.js, hooks Husky e configurações locais do VS Code.
- ESLint (`.eslintrc.json`): aplica `eslint:recommended`, regras recomendadas do Jest, `next/core-web-vitals` e integração com Prettier; `no-secrets/no-secrets` é erro. Secretlint (`.secretlintrc.json`) usa o preset recomendado para detectar possíveis segredos e mascara os resultados.
- Commitlint (`commitlint.config.js`) segue Conventional Commits. Em PRs, o workflow verifica os commits entre a base e o HEAD; o hook `commit-msg` verifica a mensagem. O hook `pre-commit` executa `lint-staged`: Prettier e Secretlint nos arquivos staged e ESLint nos arquivos JavaScript/TypeScript.
- Para criar commits, use `npm run commit` e preencha o Commitizen com tipo, escopo quando necessário e descrição fiel, em conformidade com o Commitlint. O cabeçalho aceita até 100 caracteres; a descrição começa com minúscula e não termina em ponto. Use corpo, breaking changes e referências a issues quando pertinentes, com linhas de até 100 caracteres e separação por linha em branco.
- O projeto usa CRLF; nesta configuração, `git diff --check` sinalizou o CR como espaço em branco. Use `git -c core.whitespace=cr-at-eol diff --check` para verificar o diff respeitando os finais de linha do projeto.
- Os linters são as fontes de verdade para detalhes não listados aqui; não desative regras nem ignore arquivos do projeto apenas para fazer uma verificação passar.

## Skills do projeto

- `vercel-react-best-practices`: orientações de desempenho para React e Next.js, instaladas em `.agents/skills/vercel-react-best-practices/` a partir de `vercel-labs/agent-skills`. Leia `SKILL.md` e as regras relevantes para a tarefa; caminhos relativos são resolvidos a partir desse diretório. A disponibilidade foi confirmada no catálogo de uma nova sessão do Codex em 2026-11-27.
- A skill pertence ao conjunto de arquivos desta branch. Confirme sua presença e disponibilidade ao trocar de branch ou iniciar outra sessão.

## Bugs e limitações pendentes

- Os endpoints de criação, consulta e atualização de usuários retornam objetos que incluem o hash de senha; `GET /api/v1/user` também o retorna. A correção exige revisar as respostas e os testes que atualmente esperam esse campo.
- Na base analisada, `PATCH /api/v1/users/[username]` e `POST /api/v1/migrations` não verificam autenticação ou autorização nos seus handlers. Avaliar proteção antes de exposição a usuários não confiáveis.
- Em 2026-11-28, após atualizar Next.js e `shell-quote`, o npm informou 30 vulnerabilidades nas dependências, incluindo 21 altas e nenhuma crítica; uma auditoria anterior das dependências de produção apontou 10, sendo 8 altas. Avaliar as dependências afetadas, incluindo `nodemailer`, `node-pg-migrate` e o `postcss` transitivo, e a aplicabilidade dos alertas antes de atualizações adicionais.
- O levantamento é estático: os testes de integração e o funcionamento dos serviços não foram executados nesta tarefa. Não há outras falhas confirmadas por execução registradas aqui.

## Próximos passos

- Priorizar a revisão da exposição de hashes e da autorização dos endpoints mencionados.
- Quando necessário, avaliar as alterações existentes na branch `authorization` em relação à `main`, sem presumir que já estejam incorporadas.
- Atualizar esta memória junto com cada tarefa, removendo pendências resolvidas e registrando novas decisões e validações.

## Histórico de tarefas

### 2026-11-28 — Correção do bloqueio de deploy

- O deploy do commit `9906d63` compilou, mas a Vercel bloqueou a publicação pela versão Next.js 15.0.3 associada ao CVE-2025-66478. Atualizados `package.json` e `package-lock.json` para Next.js 15.5.29, preservando a alteração existente da versão do projeto para 1.1.0; a dependência transitiva de desenvolvimento `shell-quote` também foi atualizada para corrigir um alerta crítico.
- Decisão: permanecer na linha Next.js 15 e React 18, compatíveis com o Pages Router existente. Referência: https://nextjs.org/blog/CVE-2025-66478. O status da Vercel no GitHub confirmou o deploy do commit `3059661` com sucesso.
- Validação: build de produção e linters do projeto; verificação isolada do lockfile e execução simples do `concurrently`. Testes de integração não executados, pois o orquestrador pode apagar o schema do banco. A auditoria ainda apresenta as pendências registradas acima.

### 2026-11-28 — Atualização para Node.js 24

- Atualizados `.nvmrc`, `package.json`, `package-lock.json` e os workflows de lint e testes para usar Node.js 24; os workflows obtêm a versão de `package.json`. Atualizada esta memória para refletir a configuração.
- Validação: Prettier, ESLint e Secretlint passaram; `npm ci --dry-run --ignore-scripts --offline` passou com cópias isoladas dos arquivos de dependências, sem realizar instalação. A verificação de espaços do diff passou com `cr-at-eol`. Testes de integração não executados; pendências da aplicação permanecem as mesmas.

### 2026-11-28 — Preparação da publicação da branch

- Preparados `AGENTS.md`, `PROJECT_MEMORY.md`, `.gitignore`, `.prettierignore` e `.agents/skills/vercel-react-best-practices/` para commit e envio na branch `memoria-persistente`; os ajustes mantêm as configurações locais de `.vscode/` fora do Git.
- Validação: Prettier, ESLint e Secretlint passaram. A verificação de espaços com `cr-at-eol` apontou quebras de linha Markdown intencionais na documentação da skill; nos demais arquivos preparados, não apontou problemas. Testes de integração não executados para alterações documentais e de configuração. Pendências da aplicação permanecem as mesmas.

### 2026-11-28 — Padronização de commits

- Atualizados `AGENTS.md` e `PROJECT_MEMORY.md` com a regra de usar `npm run commit` e preencher o Commitizen segundo as alterações e as regras do Commitlint.
- Validação: configuração do Commitizen e regras do Commitlint conferidas; linters do projeto e exemplo de mensagem convencional verificados. Testes de integração não executados por se tratar de documentação. Nenhum commit foi solicitado nesta tarefa; pendências da aplicação permanecem as mesmas.

### 2026-11-27 — Validação de linters e padronização

- Atualizados `.prettierignore` e `PROJECT_MEMORY.md`; os arquivos da skill em `.agents/skills/vercel-react-best-practices/` foram formatados pelo Prettier. A configuração local já existente `.vscode/` foi preservada e excluída somente do Prettier.
- Decisão: registrar os comandos e configurações de Prettier, EditorConfig, ESLint, Secretlint e Commitlint nesta memória, mantendo os próprios arquivos de configuração como fonte de verdade.
- Validação: Prettier, ESLint e Secretlint passaram no projeto com Node.js 24.22.2; Commitlint consultado para os commits entre `main` e `HEAD`, sem commits novos nesse intervalo. O diff passou na verificação de espaços com `cr-at-eol`; a verificação padrão sinalizou CRLF. Testes de integração não executados: a tarefa trata de formatação e documentação. Pendências da aplicação permanecem as mesmas.

### 2026-11-27 — Skill de boas práticas React

- Executado o comando solicitado `npx skills use` com `--yes`; a versão 1.9.1 rejeitou essa opção. A execução sem `--yes` gerou a skill e arquivos temporários de suporte, cuja saída completa foi lida.
- A skill foi instalada no projeto em `.agents/skills/vercel-react-best-practices/` e este arquivo foi atualizado. Decisão: manter a instalação no projeto para consulta futura, sem alterar código da aplicação.
- Validação: os arquivos instalados coincidem com os arquivos de suporte gerados; `npx skills list --agent codex --json` listou a skill e `codex debug prompt-input` confirmou sua descoberta. Testes de integração não executados; pendências da aplicação permanecem as mesmas.

### 2026-11-27 — Configuração da memória persistente

- Criados `AGENTS.md` e `PROJECT_MEMORY.md` na branch `memoria-persistente`, a partir da `main`.
- Decisão: manter instruções permanentes em `AGENTS.md` e um resumo atualizável com histórico e pendências neste arquivo; o agente atualiza a memória ao concluir cada tarefa.
- Código e histórico analisados. Validação: Prettier e Secretlint dos dois arquivos. Testes de integração não executados para esta alteração documental; eles recriam o schema do banco. Nenhuma funcionalidade da aplicação foi alterada.
