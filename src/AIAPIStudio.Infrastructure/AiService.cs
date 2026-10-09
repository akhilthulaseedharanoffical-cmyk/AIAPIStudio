using System.Net.Http.Json;
using AIAPIStudio.Application;
using Microsoft.Extensions.Configuration;

namespace AIAPIStudio.Infrastructure;
public sealed class OpenAiCompatibleService(IHttpClientFactory factory,IConfiguration cfg):IAiService
{
    async Task<AiResponse> Call(string instruction,CancellationToken ct)
    {
        var endpoint=cfg["AI:Endpoint"]; var key=cfg["AI:ApiKey"]; var model=cfg["AI:Model"]??"gpt";
        if(string.IsNullOrWhiteSpace(endpoint)||string.IsNullOrWhiteSpace(key)) return new("AI provider is not configured. Set AI:Endpoint, AI:ApiKey and AI:Model.",model,true);
        using var req=new HttpRequestMessage(HttpMethod.Post,endpoint); req.Headers.Authorization=new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer",key);
        req.Content=JsonContent.Create(new{model,messages=new[]{new{role="system",content="You are an API development assistant. Never execute destructive actions. Return concise technical guidance."},new{role="user",content=instruction}}});
        using var res=await factory.CreateClient("AI").SendAsync(req,ct); var text=await res.Content.ReadAsStringAsync(ct);
        return new(text,model,true);
    }
    public Task<AiResponse> GenerateRequestAsync(string instruction,CancellationToken ct)=>Call("Generate an HTTP API request from this instruction: "+instruction,ct);
    public Task<AiResponse> AnalyzeErrorAsync(string error,CancellationToken ct)=>Call("Analyze this API error and suggest safe debugging steps: "+error,ct);
}