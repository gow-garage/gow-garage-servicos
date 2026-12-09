// =============================================================================
// Módulo servicos — catálogo de mão de obra (GOW-GARAGE.md, seção 2).
// Tabela: servicos(id, nome, descricao, categoria, tempo_estimado_min, valor, ativo)
// O Dapper mapeia snake_case -> PascalCase (tempo_estimado_min -> TempoEstimadoMin).
//
// Os endpoints entram no grupo "servicos" de MapServicos(): não precisa mexer no Program.cs.
// =============================================================================
using System.Security.Claims;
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

// Corpo do POST/PUT. Tudo anulável para a validação dizer o que faltou (400), em vez de o
// JSON falhar ao converter.
public record ServicoEntrada(string? Nome, string? Descricao, string? Categoria, int? TempoEstimadoMin, decimal? Valor);

public static class ServicosEndpoints
{
    private const string Colunas = "id, nome, descricao, categoria, tempo_estimado_min, valor, ativo";

    // Busca sem acento (#31): cada letra de Acentuadas vira a da mesma posição em SemAcento.
    private const string Acentuadas = "ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇçÑñ";
    private const string SemAcento  = "AAAAAaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCcNn";

    public static RouteGroupBuilder MapServicos(this WebApplication app)
    {
        var servicos = app.MapGroup("/api/servicos").WithTags("Serviços");
        servicos.MapCategorias();                       // GET /api/servicos/categorias (GG2-08)

        servicos.MapGet("/", Listar).WithSummary("Listar serviços (só ativos por padrão)");
        // {id:int}: /api/servicos/categorias não é confundido com um id
        servicos.MapGet("/{id:int}", Detalhar).WithSummary("Detalhar serviço (inclusive inativo)");
        servicos.MapPost("/", Criar).SoQuemGrava().WithSummary("Cadastrar serviço");
        servicos.MapPut("/{id:int}", Editar).SoQuemGrava().WithSummary("Editar serviço");
        servicos.MapPost("/{id:int}/desativar", Desativar).SoQuemGrava().WithSummary("Desativar serviço (sai da lista e do orçamento)");

        return servicos;
    }

    // GET /api/servicos?categoria=&busca=&todos=false&pagina=1&tamanho=20 (GG2-06)
    // Rota que o grupo 3 consome: o formato segue CONTRATO-ORCAMENTOS.md.
    // busca: no nome, na descrição e na categoria, sem diferenciar maiúsculas (contrato)
    // nem acentos (#31): "Diagno" acha "Diagnóstico", "ÓLEO" acha "óleo".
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
        // translate() tira o acento dos dois lados (texto e termo) e o ilike ignora a maiúscula.
        // Sem a extensão unaccent e sem depender do locale do banco (no "C" o ilike só
        // iguala maiúsculas ASCII; por isso as acentuadas maiúsculas também estão na lista).
        const string termo = $"translate(@busca, '{Acentuadas}', '{SemAcento}')";
        const string where = $"""
            where (@todos or ativo)
              and (cast(@categoria as text) is null or categoria = @categoria)
              and (cast(@busca as text) is null
                   or translate(nome, '{Acentuadas}', '{SemAcento}') ilike '%' || {termo} || '%'
                   or translate(descricao, '{Acentuadas}', '{SemAcento}') ilike '%' || {termo} || '%'
                   or translate(categoria, '{Acentuadas}', '{SemAcento}') ilike '%' || {termo} || '%')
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

    // POST /api/servicos (GG2-09): nasce ativo; 201 com Location /api/servicos/{id}
    private static async Task<IResult> Criar(ServicoEntrada entrada, NpgsqlDataSource db,
        ClaimsPrincipal usuario, ILogger<Program> log)
    {
        var erros = Validar(entrada);
        if (erros.Count > 0) return Results.ValidationProblem(erros);

        await using var conexao = await db.OpenConnectionAsync();
        var servico = await conexao.QuerySingleAsync<Servico>($"""
            insert into servicos (nome, descricao, categoria, tempo_estimado_min, valor, ativo)
            values (@Nome, @Descricao, @Categoria, @TempoEstimadoMin, @Valor, true)
            returning {Colunas}
            """, Normalizar(entrada));

        log.LogInformation("Serviço {ServicoId} criado por {Login}", servico.Id, usuario.Identity?.Name);
        return Results.Created($"/api/servicos/{servico.Id}", servico);
    }

    // PUT /api/servicos/{id} (GG2-09): troca os dados; "ativo" não muda aqui (GG2-10 desativa)
    private static async Task<IResult> Editar(int id, ServicoEntrada entrada, NpgsqlDataSource db,
        ClaimsPrincipal usuario, ILogger<Program> log)
    {
        var erros = Validar(entrada);
        if (erros.Count > 0) return Results.ValidationProblem(erros);

        var e = Normalizar(entrada);
        await using var conexao = await db.OpenConnectionAsync();
        var servico = await conexao.QuerySingleOrDefaultAsync<Servico>($"""
            update servicos
               set nome = @Nome, descricao = @Descricao, categoria = @Categoria,
                   tempo_estimado_min = @TempoEstimadoMin, valor = @Valor
             where id = @id
            returning {Colunas}
            """, new { id, e.Nome, e.Descricao, e.Categoria, e.TempoEstimadoMin, e.Valor });
        if (servico is null) return NaoEncontrado(id);

        log.LogInformation("Serviço {ServicoId} atualizado por {Login}", servico.Id, usuario.Identity?.Name);
        return Results.Ok(servico);
    }

    // POST /api/servicos/{id}/desativar (GG2-10): ativo = false, sem apagar.
    // Desativar de novo também é 200. Some da lista padrão (e do orçamento do grupo 3),
    // mas continua em GET /api/servicos/{id} e com todos=true.
    private static async Task<IResult> Desativar(int id, NpgsqlDataSource db,
        ClaimsPrincipal usuario, ILogger<Program> log)
    {
        await using var conexao = await db.OpenConnectionAsync();
        var servico = await conexao.QuerySingleOrDefaultAsync<Servico>(
            $"update servicos set ativo = false where id = @id returning {Colunas}", new { id });
        if (servico is null) return NaoEncontrado(id);

        log.LogInformation("Serviço {ServicoId} desativado por {Login}", servico.Id, usuario.Identity?.Name);
        return Results.Ok(servico);
    }

    // O banco aceita nulo em tudo: quem valida é a API. O contrato com o grupo 3 diz que
    // nome, categoria, tempoEstimadoMin e valor nunca vêm nulos.
    private static Dictionary<string, string[]> Validar(ServicoEntrada e)
    {
        var erros = new Dictionary<string, string[]>();
        if (string.IsNullOrWhiteSpace(e.Nome)) erros["nome"] = ["obrigatório"];
        if (string.IsNullOrWhiteSpace(e.Categoria)) erros["categoria"] = ["obrigatória"];

        if (e.TempoEstimadoMin is null) erros["tempoEstimadoMin"] = ["obrigatório"];
        else if (e.TempoEstimadoMin <= 0) erros["tempoEstimadoMin"] = ["deve ser maior que 0"];

        if (e.Valor is null) erros["valor"] = ["obrigatório"];
        else if (e.Valor < 0) erros["valor"] = ["não pode ser negativo"];
        else if (e.Valor >= ValorMaximo) erros["valor"] = ["deve ser menor que 10 bilhões"];

        return erros;
    }

    private const decimal ValorMaximo = 10_000_000_000m; // numeric(12,2)

    private static ServicoEntrada Normalizar(ServicoEntrada e) => e with
    {
        Nome = e.Nome?.Trim(),
        Descricao = string.IsNullOrWhiteSpace(e.Descricao) ? null : e.Descricao.Trim(),
        Categoria = e.Categoria?.Trim(),
    };

    // Só admin e grupo gravam; convidado (plateia) fica só com leitura -> 403
    private static TBuilder SoQuemGrava<TBuilder>(this TBuilder endpoint) where TBuilder : IEndpointConventionBuilder =>
        endpoint.RequireAuthorization(p => p.RequireRole("admin", "grupo"));

    private static IResult NaoEncontrado(int id) =>
        Results.Problem(title: "Serviço não encontrado", detail: $"Serviço {id} não existe.", statusCode: 404);
}
