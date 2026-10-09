using System.Diagnostics;
using System.Net;
using System.Text;
using System.Text.Json;
using AIAPIStudio.Application;
using AIAPIStudio.Domain;

namespace AIAPIStudio.Infrastructure;

public sealed class HttpApiExecutor(IHttpClientFactory factory, AppDbContext db) : IApiExecutor
{
    public async Task<ApiExecutionResult> ExecuteAsync(ApiRequestDefinition request,CancellationToken ct)
    {
        if(!Uri.TryCreate(request.Url,UriKind.Absolute,out var uri) || uri.Scheme is not ("http" or "https"))
            throw new ArgumentException("Only absolute HTTP/HTTPS URLs are allowed.");
        var addresses=await Dns.GetHostAddressesAsync(uri.Host,ct);
        if(addresses.Any(IsPrivate)) throw new InvalidOperationException("Requests to private or loopback network addresses are blocked.");
        using var client=factory.CreateClient("Execution");
        using var msg=new HttpRequestMessage(new HttpMethod(request.Method),request.Url);
        var headers=JsonSerializer.Deserialize<Dictionary<string,string>>(request.HeadersJson) ?? [];
        foreach(var h in headers) msg.Headers.TryAddWithoutValidation(h.Key,h.Value);
        if(request.Body is not null) msg.Content=new StringContent(request.Body,Encoding.UTF8,request.BodyContentType??"application/json");
        var sw=Stopwatch.StartNew(); using var res=await client.SendAsync(msg,HttpCompletionOption.ResponseContentRead,ct); sw.Stop();
        var body=await res.Content.ReadAsStringAsync(ct);
        if(body.Length>5_000_000) throw new InvalidOperationException("Response exceeds 5 MB limit.");
        var hs=res.Headers.Concat(res.Content.Headers).GroupBy(x=>x.Key).ToDictionary(g=>g.Key,g=>g.SelectMany(x=>x.Value).ToArray());
        var result=new ApiExecutionResult(Guid.NewGuid(),(int)res.StatusCode,res.ReasonPhrase??"",hs,body,res.Content.Headers.ContentType?.MediaType??"text/plain",sw.ElapsedMilliseconds);
        db.Executions.Add(new ApiExecution{Id=result.ExecutionId,RequestId=request.Id,Method=request.Method,Url=request.Url,StatusCode=result.StatusCode,ReasonPhrase=result.ReasonPhrase,ContentType=result.ContentType,DurationMs=result.DurationMs,HeadersJson=JsonSerializer.Serialize(result.Headers),Body=result.Body});
        await db.SaveChangesAsync(ct);
        return result;
    }
    static bool IsPrivate(IPAddress ip)=>IPAddress.IsLoopback(ip)||ip.IsIPv6LinkLocal||ip.IsIPv6SiteLocal||ip.GetAddressBytes()[0] switch {10=>true,127=>true,169=>ip.GetAddressBytes()[1]==254,172=>ip.GetAddressBytes()[1] is >=16 and <=31,192=>ip.GetAddressBytes()[1]==168,_=>false};
}