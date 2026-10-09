using AIAPIStudio.Domain;

namespace AIAPIStudio.Application;

public record ApiExecutionResult(Guid ExecutionId,int StatusCode,string ReasonPhrase,Dictionary<string,string[]> Headers,string Body,string ContentType,long DurationMs);
public record InteractiveComponent(string Type,string Id,string Label,string? Value,string? SelectionPath);
public record InteractiveDefinition(string Title,string RootType,IReadOnlyList<InteractiveComponent> Components);
public record MappingRule(string SourcePath,string TargetPath,bool Required=true,string? DefaultValue=null,string? Transformation=null);
public record MappingResult(bool Success,Dictionary<string,object?> Values,List<string> Errors);
public record AiResponse(string Content,string Model,bool RequiresApproval=true);
public interface IApiExecutor { Task<ApiExecutionResult> ExecuteAsync(ApiRequestDefinition request,CancellationToken ct); }
public interface IInteractiveResponseService { InteractiveDefinition Build(string body,string contentType); }
public interface IMappingService { MappingResult Apply(string sourceJson,IReadOnlyCollection<MappingRule> rules); }
public interface IWorkflowService { Task<WorkflowExecution> ExecuteAsync(Guid workflowId,CancellationToken ct); }
public interface IAiService { Task<AiResponse> GenerateRequestAsync(string instruction,CancellationToken ct); Task<AiResponse> AnalyzeErrorAsync(string error,CancellationToken ct); }
public interface ITokenService { string Create(User user); }
