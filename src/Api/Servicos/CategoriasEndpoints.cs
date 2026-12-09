// =============================================================================
// GET /api/servicos/categorias (GG2-08) — categorias existentes, para o filtro da tela.
// Vem do banco (nada de lista fixa): serviço cadastrado numa categoria nova já aparece.
// =============================================================================
using Dapper;
using Npgsql;

namespace Api.Servicos;

public static class CategoriasEndpoints
{
    public static RouteGroupBuilder MapCategorias(this RouteGroupBuilder servicos)
    {
        servicos.MapGet("/categorias", Listar)
            .WithSummary("Categorias existentes (sem repetição, em ordem alfabética)");
        return servicos;
    }

    // Ordem alfabética sem depender da collation do banco: o Postgres do cluster (CloudNativePG)
    // e o do docker compose podem ordenar acento diferente ("Elétrica" no fim da lista com
    // collation C). Ordena por uma chave sem acento e em minúsculas, que dá o mesmo resultado nos dois.
    private const string Sql = """
        select categoria
        from (select distinct btrim(categoria) as categoria
              from servicos
              where categoria is not null and btrim(categoria) <> '') c
        order by translate(lower(categoria),
                           'áàâãäéèêëíìîïóòôõöúùûüç',
                           'aaaaaeeeeiiiiooooouuuuc'),
                 categoria
        """;

    private static async Task<IResult> Listar(NpgsqlDataSource db)
    {
        await using var conexao = await db.OpenConnectionAsync();
        var categorias = await conexao.QueryAsync<string>(Sql);
        return Results.Ok(categorias.AsList());
    }
}
