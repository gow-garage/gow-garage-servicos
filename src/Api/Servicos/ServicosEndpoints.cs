// =============================================================================
// Módulo servicos — catálogo de mão de obra (GOW-GARAGE.md, seção 2).
// Tabela: servicos(id, nome, descricao, categoria, tempo_estimado_min, valor, ativo)
// O Dapper mapeia snake_case -> PascalCase (tempo_estimado_min -> TempoEstimadoMin).
//
// Os endpoints entram no grupo "servicos" de MapServicos(): não precisa mexer no Program.cs.
// =============================================================================
using System.Text.Json.Serialization;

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
    public static RouteGroupBuilder MapServicos(this WebApplication app)
    {
        var servicos = app.MapGroup("/api/servicos").WithTags("Serviços");

        return servicos;
    }
}
