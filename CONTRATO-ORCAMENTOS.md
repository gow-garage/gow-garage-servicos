# Contrato Serviços → Orçamentos (GG2-05)

Formato que o módulo **Orçamentos** (grupo 3) consome do módulo **Serviços** (grupo 2).

| | |
|---|---|
| Status | **APROVADO** |
| Responsável (grupo 2) | Lucas Vinícius |
| Aprovado por (grupo 3) | TL do grupo 3 — 2026-12-09 |

**Regra de evolução:** depois de aprovado, só entram mudanças que **acrescentam campo**.
Nenhum campo é renomeado, removido ou muda de tipo.

## Rota

```
GET http://gow-garage-servicos-api.servicos.svc/api/servicos?busca=<texto>
Authorization: Bearer <token do usuário logado>   (repassado pelo OutrosModulos)
```

- Endereço **interno** (dentro do cluster), **sem** o prefixo `/servicos`.
- O endereço vem da config `Servicos:Servicos` (ConfigMap `plataforma`) — não fixar no código.

| Parâmetro | Padrão | Uso |
|---|---|---|
| `busca` | — | texto buscado em `nome`, `descricao` e `categoria`, sem diferenciar maiúsculas |
| `pagina` | `1` | começa em 1 |
| `tamanho` | `20` | máximo 100 |
| `categoria` | — | opcional, filtro exato |
| `todos` | `false` | Orçamentos **não** usa: só serviços ativos aparecem |

## Resposta 200

```json
{
  "itens": [
    {
      "id": 33,
      "nome": "Troca de pastilhas de freio dianteiras",
      "descricao": "Substituição das pastilhas e verificação dos discos.",
      "categoria": "Freios",
      "tempoEstimadoMin": 60,
      "valor": 100.00,
      "ativo": true
    }
  ],
  "pagina": 1,
  "tamanho": 20,
  "total": 1
}
```

### Item

| Campo | Tipo | Nulo? | Observação |
|---|---|---|---|
| `id` | int | não | vira o `ref_id` em `orcamento_itens` |
| `nome` | string | não | |
| `descricao` | string | **sim** | |
| `categoria` | string | não | |
| `tempoEstimadoMin` | int | não | minutos |
| `valor` | number (2 casas) | não | `decimal`, nunca string; Orçamentos **copia** o valor no momento da inclusão |
| `ativo` | bool | não | na busca é sempre `true` |

### Lista

| Campo | Tipo | Observação |
|---|---|---|
| `itens` | array de Item | vazio quando nada casa (**não** é 404) |
| `pagina` | int | |
| `tamanho` | int | |
| `total` | int | total de resultados da busca, não só desta página |

JSON em **camelCase**. Nenhum campo além dos listados.

## Erros

| Situação | Resposta | O que Orçamentos faz |
|---|---|---|
| Nada encontrado | `200` com `itens: []` | mostra "nenhum serviço" |
| Token ausente/vencido | `401` | pede novo login |
| Parâmetro inválido (`tamanho` > 100 etc.) | `400` `ProblemDetails` | — |
| Serviços fora do ar / timeout (3 s) | `5xx` ou sem resposta | **digitar o item à mão** + aviso "Serviços fora do ar" |

## Teste de aceite

**Cenário:** Orçamentos busca um serviço
**Dado** que o grupo 3 chama `GET /api/servicos?busca=freio`
**Quando** Serviços responde
**Então** o JSON tem exatamente os campos combinados, em camelCase.

```bash
# TOKEN: localStorage "gowgarage.token" no navegador logado no portal
curl -s -H "Authorization: Bearer $TOKEN" \
  "https://garage.gowsolucoes.dev/servicos/api/servicos?busca=freio" | jq '
  (keys == ["itens","pagina","tamanho","total"]) and
  (.itens | all(keys == ["ativo","categoria","descricao","id","nome","tempoEstimadoMin","valor"]))'
# esperado: true
```

## Serviços fora do ar de propósito (GG2-14)

| | |
|---|---|
| Quando | _dia/horário combinado_ |
| Duração | _ex.: 15 min_ |
| Como | `replicas: 0` no `k8s/deployment.yaml` via Git; volta com `git revert` |
| Esperado em Orçamentos | busca mostra o aviso e permite digitar o item à mão; nada quebra |
