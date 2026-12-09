// =============================================================================
// Módulo servicos — catálogo de mão de obra (GOW-GARAGE.md, seção 2).
// Tabela: servicos(id, nome, descricao, categoria, tempo_estimado_min, valor, ativo)
// O Dapper mapeia snake_case -> PascalCase (tempo_estimado_min -> TempoEstimadoMin).
//
// Os endpoints entram no grupo "servicos" de MapServicos(): não precisa mexer no Program.cs.
// =============================================================================
using System.Text.Json.Serialization;
using Dapper;
using Npgsql;

namespace Api.Servicos;

public record Servico(
    int Id,
    string Nome,
    string? Descricao,
    string? Categoria,
    int TempoEstimadoMin,
    decimal Valor,
    bool Ativo);

// Lista paginada padrão do Gow Garage: { itens, pagina, tamanho, total }
// C# não deixa uma propriedade ter o nome do tipo (CS0542), por isso PaginaAtual,
// que sai no JSON como "pagina".
public record Pagina<T>(
    IReadOnlyList<T> Itens,
    [property: JsonPropertyName("pagina")] int PaginaAtual,
    int Tamanho,
    int Total);

public static class ServicosEndpoints
{
    private const string Colunas = "id, nome, descricao, categoria, tempo_estimado_min, valor, ativo";

    public static RouteGroupBuilder MapServicos(this WebApplication app)
    {
        var servicos = app.MapGroup("/api/servicos").WithTags("Serviços");
        servicos.MapCategorias();                       // GET /api/servicos/categorias (GG2-08)

        servicos.MapGet("/", Listar).WithSummary("Listar serviços (só ativos por padrão)");
        // {id:int}: /api/servicos/categorias não é confundido com um id
        servicos.MapGet("/{id:int}", Detalhar).WithSummary("Detalhar serviço (inclusive inativo)");

        return servicos;
    }

    // GET /api/servicos?categoria=&busca=&todos=false&pagina=1&tamanho=20 (GG2-06)
    // Rota que o grupo 3 consome: o formato segue CONTRATO-ORCAMENTOS.md.
    // busca: no nome, na descrição e na categoria, sem diferenciar maiúsculas (contrato).
    private static async Task<IResult> Listar(NpgsqlDataSource db,
        string? categoria, string? busca, bool todos = false, int pagina = 1, int tamanho = 20)
    {
        var erros = new Dictionary<string, string[]>();
        if (pagina < 1) erros["pagina"] = ["deve ser 1 ou maior"];
        if (tamanho is < 1 or > 100) erros["tamanho"] = ["deve estar entre 1 e 100"];
        if (erros.Count > 0) return Results.ValidationProblem(erros);

        var filtro = new
        {
            todos,
            categoria = string.IsNullOrWhiteSpace(categoria) ? null : categoria.Trim(),
            busca = string.IsNullOrWhiteSpace(busca) ? null : busca.Trim(),
            tamanho,
            pular = (pagina - 1) * tamanho,
        };
        const string where = """
            where (@todos or ativo)
              and (cast(@categoria as text) is null or categoria = @categoria)
              and (cast(@busca as text) is null
                   or nome ilike '%' || @busca || '%'
                   or descricao ilike '%' || @busca || '%'
                   or categoria ilike '%' || @busca || '%')
            """;

        await using var conexao = await db.OpenConnectionAsync();
        var itens = await conexao.QueryAsync<Servico>(
            $"select {Colunas} from servicos {where} order by nome, id limit @tamanho offset @pular", filtro);
        var total = await conexao.ExecuteScalarAsync<int>($"select count(*) from servicos {where}", filtro);

        return Results.Ok(new Pagina<Servico>(itens.AsList(), pagina, tamanho, total));
    }

    // GET /api/servicos/{id} (GG2-07)
    // Devolve mesmo se estiver inativo: um orçamento antigo ainda pode apontar para ele.
    private static async Task<IResult> Detalhar(int id, NpgsqlDataSource db)
    {
        await using var conexao = await db.OpenConnectionAsync();
        var servico = await conexao.QuerySingleOrDefaultAsync<Servico>(
            $"select {Colunas} from servicos where id = @id", new { id });

        return servico is null ? NaoEncontrado(id) : Results.Ok(servico);
    }

    private static IResult NaoEncontrado(int id) =>
        Results.Problem(title: "Serviço não encontrado", detail: $"Serviço {id} não existe.", statusCode: 404);
}
