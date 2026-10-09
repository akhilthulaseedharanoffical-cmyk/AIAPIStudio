using System.Text.Json;
using AIAPIStudio.Application;

namespace AIAPIStudio.Infrastructure;

public sealed class InteractiveResponseService : IInteractiveResponseService
{
    public InteractiveDefinition Build(string body,string contentType)
    {
        var list=new List<InteractiveComponent>();
        if(contentType.Contains("json",StringComparison.OrdinalIgnoreCase))
        {
            try { using var doc=JsonDocument.Parse(body); Walk(doc.RootElement,"$",list); }
            catch { list.Add(new("Text","raw","Response",body,"$")); }
        } else list.Add(new("Text","raw","Response",body,"$"));
        return new("Interactive Response","Container",list);
    }
    static void Walk(JsonElement e,string path,List<InteractiveComponent> list)
    {
        if(e.ValueKind==JsonValueKind.Object) foreach(var p in e.EnumerateObject())
        { var cp=$"{path}.{p.Name}"; if(p.Value.ValueKind is JsonValueKind.String or JsonValueKind.Number or JsonValueKind.True or JsonValueKind.False) list.Add(new("Field",Guid.NewGuid().ToString("N"),p.Name,p.Value.ToString(),cp)); else Walk(p.Value,cp,list); }
        else if(e.ValueKind==JsonValueKind.Array){var i=0;foreach(var x in e.EnumerateArray())Walk(x,$"{path}[{i++}]",list);}
    }
}
public sealed class MappingService : IMappingService
{
    public MappingResult Apply(string sourceJson,IReadOnlyCollection<MappingRule> rules)
    {
        using var doc=JsonDocument.Parse(sourceJson); var values=new Dictionary<string,object?>(); var errors=new List<string>();
        foreach(var r in rules){ if(TryGet(doc.RootElement,r.SourcePath,out var v)) values[r.TargetPath]=Transform(v?.ToString(),r.Transformation); else if(r.Required && r.DefaultValue is null) errors.Add($"Missing required path: {r.SourcePath}"); else values[r.TargetPath]=r.DefaultValue; }
        return new(errors.Count==0,values,errors);
    }
    static bool TryGet(JsonElement root,string path,out JsonElement? value){value=null;var p=path.TrimStart('$','.').Split('.',StringSplitOptions.RemoveEmptyEntries);var c=root;foreach(var s in p){if(c.ValueKind!=JsonValueKind.Object||!c.TryGetProperty(s,out c))return false;}value=c;return true;}
    static object? Transform(string? v,string? t)=>t?.ToLowerInvariant() switch{"uppercase"=>v?.ToUpperInvariant(),"lowercase"=>v?.ToLowerInvariant(),"integer"=>int.TryParse(v,out var i)?i:v,"decimal"=>decimal.TryParse(v,out var d)?d:v,_=>v};
}