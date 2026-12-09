# CLAUDE.md — gow-garage-servicos (grupo 2, módulo Serviços)

Módulo **Serviços** do Gow Garage (hands-on de Kubernetes do Gow Academy): catálogo de mão de
obra da oficina. API .NET 10 (minimal API + Dapper + Postgres) e front Vite com `gow-garage-ui`,
publicados por GitOps (merge na `main` → GitHub Actions → Argo CD → produção).

| Leia | Para quê |
|---|---|
| [GOW-GARAGE.md](GOW-GARAGE.md) | tabela, endpoints e tela do módulo; padrões de API |
| [CONTRATO-ORCAMENTOS.md](CONTRATO-ORCAMENTOS.md) | o JSON que o grupo 3 consome (só se acrescenta campo) |
| [DESENVOLVIMENTO-LOCAL.md](DESENVOLVIMENTO-LOCAL.md) | rodar banco + API + front localmente |
| [INTEGRACAO.md](INTEGRACAO.md) | chamadas entre módulos (`OutrosModulos`) |
| Issue #4 (GG2-00) | fluxo do time e definição de pronto |

## Fluxo do time (issue #4)

- Tudo entra por **PR para a `main` do original** (`gow-garage/gow-garage-servicos`); o **Marcus**
  (@Rexpull, lead) revisa e faz os merges, um por vez, esperando *Healthy* no Argo CD.
- Merge na `main` = deploy em produção. Quebrou? Primeiro `git revert`, depois investigamos.
- PR pequeno, dizendo o que mudou e como testou, com `Closes #<issue>` na descrição.
- Não mexer em `k8s/ingress.yaml`, `src/Api/Plataforma/` nem no `newTag` de `k8s/kustomization.yaml`.
- Nada de senha ou token no Git. As `dev-keys/` são de dev e públicas de propósito.
- Endpoints novos entram em `src/Api/Servicos/ServicosEndpoints.cs`, dentro de `MapServicos()`.
  Não mexer no `Program.cs`. Manter a pasta `Exemplo/`: os outros grupos testam integração por ela.

### Trabalhando por fork

Quem não tem push no original trabalha num fork (`origin` = fork, `upstream` = original).

- **Sincronize o fork antes de cada commit, push ou PR:**
  `gh repo sync <seu-usuario>/gow-garage-servicos --source gow-garage/gow-garage-servicos --branch main`
  e depois `git fetch upstream && git merge upstream/main` na branch.
  O hook `sync-fork` bloqueia `git commit`, `git push` e `gh pr create` com a branch desatualizada.
  O Actions commita na `main` do original a cada deploy, então ela anda o tempo todo.
- Deixe o workflow `release` **desativado no fork**
  (`gh workflow disable release -R <seu-usuario>/gow-garage-servicos`). Senão, um push no fork
  gera um build e um commit de `newTag` que entram no PR.
- Pelo fork não dá para pedir revisor. Marque o @Rexpull num comentário do PR.

## Issues: validar a lista e marcar o que está em progresso

A lista é https://github.com/gow-garage/gow-garage-servicos/issues. O hook `issues` coloca no
contexto as issues e os PRs abertos no início de cada sessão.

- **Antes de começar um ticket:** confira se a issue existe e está aberta, se as dependências
  ("Depende de") já foram entregues, se ninguém está com ela e se não há PR aberto para ela.
  Respeite a ordem da issue #4.
- **Ao começar:** marque a issue como em progresso no GitHub, sem precisar pedir.
  - Com permissão no original: `gh issue edit <n> -R gow-garage/gow-garage-servicos --add-assignee @me`.
  - Sem permissão (fork): comente na issue
    `gh issue comment <n> -R gow-garage/gow-garage-servicos --body "🚧 Em progresso — @<login>, branch <branch>"`.
- **Enquanto trabalha:** se o pedido não bater com a issue (critério de aceite, escopo), avise o
  usuário antes de seguir. Releia a lista ao trocar de ticket.
- **Ao abrir o PR:** `Closes #<n>` na descrição e um comentário na issue com o link do PR.

## Mudanças que envolvem outros grupos

| Grupo | Módulo | O que tem a ver com a gente |
|---|---|---|
| grupo 1 | Peças (`pecas`) | integração opcional |
| grupo 3 | Orçamentos (`orcamentos`) | **consome** `GET /api/servicos?busca=` ([contrato](CONTRATO-ORCAMENTOS.md)); GG2-14 (Serviços fora do ar de propósito) |
| grupo 4 | Financeiro (`financeiro`) | integração opcional |
| organização | plataforma, cluster, portal | ConfigMap `plataforma`, Ingress, Argo CD, permissões |

Envolve outro grupo quando muda o que ele consome (campos, tipos, rota, paginação, erros), a
disponibilidade de Serviços (réplicas, janela fora do ar), um contrato `CONTRATO-*.md`, uma
chamada a outro módulo, ou quando depende de algo que só o outro grupo faz.

Nesses casos o agente:

1. **Avisa** o usuário, com destaque, que precisa alinhar com o grupo X, antes de seguir.
2. **Entrega a mensagem pronta**, direcionada ao grupo, no modelo abaixo, para o usuário enviar.
   O agente não envia mensagem para outro grupo por conta própria.
3. **Não muda o que o outro grupo consome** sem a confirmação do alinhamento. Pelo contrato,
   só entram mudanças que acrescentam campo.

O hook `outros-grupos` lembra disso quando o pedido cita outro grupo ou quando uma edição toca o
contrato, o JSON do `Servico`/`Pagina`, as réplicas ou uma chamada a outro módulo.

### Mensagem para outro grupo (modelo)

```
Para: grupo <n> (<módulo>)
Assunto: <uma linha>

Contexto: <o que estamos fazendo e por quê, com o ticket GG2-xx>
O que muda para vocês: <campo/rota/horário/comportamento, com exemplo>
O que precisamos de vocês: <confirmação, decisão, horário, teste>
Prazo: <quando precisamos da resposta>
Referências: <issue, PR, arquivo>
```

## Rodar e testar

```bash
docker compose up -d db                      # Postgres com dados/dump.sql
cd src/Api && dotnet run                     # API em :8080 (Development)
bash scripts/gerar-token-dev.sh              # token de dev (Git Bash no Windows)
curl -H "Authorization: Bearer $TOKEN" http://localhost:8080/api/servicos
cd frontend && npm install && npm run dev    # front em :5173
```

Definição de pronto: testado localmente (Swagger ou curl) → PR revisado e mergeado → Argo CD
*Synced + Healthy* → testado em https://garage.gowsolucoes.dev/servicos/.

## Pegadinhas

- `record Pagina<T>`: o C# não aceita uma propriedade com o nome do tipo (CS0542). Por isso existe
  `PaginaAtual` com `[JsonPropertyName("pagina")]`.
- Um grupo de rotas sem endpoint não aparece no Swagger.
- Rotas com id usam `{id:int}`, para `/api/servicos/categorias` não ser lido como id.
- As colunas da tabela `servicos` aceitam nulo. Valide na API o que o contrato diz que não é nulo
  (`nome`, `categoria`, `tempoEstimadoMin`, `valor`).
- Dinheiro é `decimal`, nunca `double`.
