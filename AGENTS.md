# Instruções permanentes para o projeto

## Antes de cada tarefa

1. Leia `PROJECT_MEMORY.md` e confira o código pertinente: a memória é um resumo, não substitui a verificação do estado atual.
2. Consulte `git status --short --branch` e preserve alterações existentes, inclusive arquivos não rastreados. Confira a branch e a base antes de criar, alterar ou publicar referências.
3. Consulte o histórico do Git sempre que necessário para recuperar decisões e implementações anteriores. Use, por exemplo, `git log --all --oneline --decorate --graph` e `git log -p -- <arquivo>`. Verifique em qual branch ou tag o código existe antes de reutilizá-lo; não repita uma implementação já concluída sem motivo.
4. Leia instruções adicionais aplicáveis e use as skills disponíveis quando forem relevantes. Respeite as instruções atuais do usuário.

## Durante o desenvolvimento

- Faça mudanças proporcionais à tarefa e preserve a arquitetura e as convenções existentes, salvo quando houver motivo para mudá-las.
- Não exponha credenciais, tokens, dados pessoais ou valores de arquivos de ambiente em código, documentação, logs ou commits.
- Antes de iniciar ou parar serviços, verifique se são compartilhados e preserve seus dados. Os testes de integração podem apagar o schema `public`: use apenas um banco de testes descartável e confira a configuração antes de executá-los.
- Execute as verificações adequadas ao escopo e registre o resultado real, incluindo falhas e verificações não executadas.

## Commits

- Quando a tarefa incluir um commit, revise a branch e o diff e prepare apenas os arquivos autorizados. Atualize a memória antes de incluir os arquivos no commit.
- Crie o commit com `npm run commit` e preencha as perguntas do Commitizen conforme as alterações reais. Use um tipo permitido pelo Commitlint, escopo quando fizer sentido e descrição curta com inicial minúscula, sem ponto final; o cabeçalho deve ter até 100 caracteres.
- Preencha corpo, alterações incompatíveis e referências a issues quando forem pertinentes. Separe corpo e rodapé do texto anterior por uma linha em branco e limite suas linhas a 100 caracteres. Não invente informações nem desative os hooks de validação.

## Ao concluir cada tarefa

- Atualize `PROJECT_MEMORY.md` automaticamente antes da resposta final e, se houver commit solicitado, antes de incluí-lo no commit. Registre a data, o que foi concluído, os arquivos alterados, decisões arquiteturais, validações, bugs ou limitações pendentes e próximos passos aplicáveis. Se uma categoria não se aplicar, indique isso sem inventar informações.
- Mantenha o resumo do estado atual coerente com o código e acrescente uma entrada curta ao histórico de tarefas. Corrija informações superadas, preserve contexto útil e diferencie fatos confirmados de hipóteses.
- Se a tarefa não alterar o projeto nem revelar informação relevante, registre esse resultado de forma concisa. Não inclua segredos ou dados pessoais na memória.
- A atualização é realizada pelo agente seguindo estas instruções; não depende de um serviço ou hook automático externo.
