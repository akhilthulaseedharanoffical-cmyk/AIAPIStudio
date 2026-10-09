using System.Text.Json;
using AIAPIStudio.Application;
using AIAPIStudio.Domain;
using AIAPIStudio.Infrastructure;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AIAPIStudio.API.Controllers;

[ApiController,Route("api/auth")]
public sealed class AuthController(AppDbContext db,ITokenService tokens):ControllerBase
{
 [HttpPost("register")] public async Task<IActionResult> Register(RegisterDto dto){if(await db.Users.AnyAsync(x=>x.Email==dto.Email))return Conflict("Email already exists");var u=new User{Email=dto.Email,DisplayName=dto.DisplayName,PasswordHash=BCrypt.Net.BCrypt.HashPassword(dto.Password)};db.Users.Add(u);var org=new Organization{Name=dto.DisplayName+"'s Organization"};db.Organizations.Add(org);db.OrganizationMembers.Add(new OrganizationMember{OrganizationId=org.Id,UserId=u.Id,Role="Owner"});var ws=new Workspace{OrganizationId=org.Id,Name="Default Workspace"};db.Workspaces.Add(ws);db.Projects.Add(new Project{WorkspaceId=ws.Id,Name="Default Project"});await db.SaveChangesAsync();return Ok(new{token=tokens.Create(u),userId=u.Id});}
 [HttpPost("login")] public async Task<IActionResult> Login(LoginDto dto){var u=await db.Users.FirstOrDefaultAsync(x=>x.Email==dto.Email);if(u is null||!BCrypt.Net.BCrypt.Verify(dto.Password,u.PasswordHash))return Unauthorized();return Ok(new{token=tokens.Create(u),userId=u.Id});}
}
public record RegisterDto(string Email,string Password,string DisplayName); public record LoginDto(string Email,string Password);

[ApiController,Route("api/requests")]
public sealed class RequestsController(AppDbContext db):ControllerBase
{
 [HttpGet] public Task<List<ApiRequestDefinition>> Get()=>db.Requests.OrderByDescending(x=>x.ModifiedAtUtc).ToListAsync();
 [HttpPost] public async Task<IActionResult> Create(ApiRequestDefinition r){db.Requests.Add(r);await db.SaveChangesAsync();return Ok(r);}
 [HttpPut("{id:guid}")] public async Task<IActionResult> Update(Guid id,ApiRequestDefinition input){var x=await db.Requests.FindAsync(id);if(x is null)return NotFound();x.Name=input.Name;x.ApiCollectionId=input.ApiCollectionId;x.Method=input.Method;x.Url=input.Url;x.HeadersJson=input.HeadersJson;x.QueryJson=input.QueryJson;x.Body=input.Body;x.BodyContentType=input.BodyContentType;x.InteractiveEnabled=input.InteractiveEnabled;x.ModifiedAtUtc=DateTime.UtcNow;await db.SaveChangesAsync();return Ok(x);}
 [HttpDelete("{id:guid}")] public async Task<IActionResult> Delete(Guid id){var x=await db.Requests.FindAsync(id);if(x is null)return NotFound();db.Remove(x);await db.SaveChangesAsync();return NoContent();}
}
[ApiController,Route("api/execution")]
public sealed class ExecutionController(IApiExecutor exec,IInteractiveResponseService interactive):ControllerBase
{
 [HttpPost("request")] public async Task<IActionResult> Execute(ApiRequestDefinition r,CancellationToken ct)=>Ok(await exec.ExecuteAsync(r,ct));
 [HttpPost("interactive")] public IActionResult Interactive([FromBody]InteractiveDto d)=>Ok(interactive.Build(d.Body,d.ContentType));
}
public record InteractiveDto(string Body,string ContentType);

[ApiController,Route("api/mappings")]
public sealed class MappingController(IMappingService service):ControllerBase
{
 [HttpPost("apply")] public IActionResult Apply(MappingDto dto)=>Ok(service.Apply(dto.SourceJson,dto.Rules));
}
public record MappingDto(string SourceJson,List<MappingRule> Rules);

[ApiController,Route("api/ai")]
public sealed class AiController(IAiService ai):ControllerBase
{
 [HttpPost("generate-request")] public Task<AiResponse> Generate(AiPrompt p,CancellationToken ct)=>ai.GenerateRequestAsync(p.Instruction,ct);
 [HttpPost("analyze-error")] public Task<AiResponse> Error(AiPrompt p,CancellationToken ct)=>ai.AnalyzeErrorAsync(p.Instruction,ct);
}
public record AiPrompt(string Instruction);

[ApiController,Route("api/projects")]
public sealed class ProjectsController(AppDbContext db):ControllerBase
{
 [HttpGet] public Task<List<Project>> Get()=>db.Projects.OrderBy(x=>x.Name).ToListAsync();
 [HttpPost] public async Task<IActionResult> Create(Project p){db.Projects.Add(p);await db.SaveChangesAsync();return Ok(p);}
}
