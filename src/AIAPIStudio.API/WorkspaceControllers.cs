using AIAPIStudio.Domain;
using AIAPIStudio.Infrastructure;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AIAPIStudio.API.Controllers;

[ApiController, Route("api/collections")]
public sealed class CollectionsController(AppDbContext db) : ControllerBase
{
    [HttpGet] public Task<List<ApiCollection>> Get(CancellationToken ct) => db.Collections.AsNoTracking().OrderBy(x => x.Name).ToListAsync(ct);
    [HttpPost] public async Task<IActionResult> Create(ApiCollection input, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(input.Name)) return BadRequest("Collection name is required.");
        if (!await db.Projects.AnyAsync(x => x.Id == input.ProjectId, ct)) return BadRequest("ProjectId must refer to an existing project.");
        var item = new ApiCollection { ProjectId = input.ProjectId, Name = input.Name.Trim() };
        db.Collections.Add(item); await db.SaveChangesAsync(ct); return Created($"/api/collections/{item.Id}", item);
    }
    [HttpDelete("{id:guid}")] public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    { var item = await db.Collections.FindAsync([id], ct); if (item is null) return NotFound(); db.Collections.Remove(item); await db.SaveChangesAsync(ct); return NoContent(); }
}

[ApiController, Route("api/environments")]
public sealed class EnvironmentsController(AppDbContext db) : ControllerBase
{
    [HttpGet] public Task<List<EnvironmentDefinition>> Get(CancellationToken ct) => db.Environments.AsNoTracking().OrderBy(x => x.Name).ToListAsync(ct);
    [HttpPost] public async Task<IActionResult> Create(EnvironmentDefinition input, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(input.Name)) return BadRequest("Environment name is required.");
        if (!await db.Projects.AnyAsync(x => x.Id == input.ProjectId, ct)) return BadRequest("ProjectId must refer to an existing project.");
        try { System.Text.Json.JsonDocument.Parse(input.VariablesJson); } catch (System.Text.Json.JsonException) { return BadRequest("VariablesJson must be valid JSON."); }
        var item = new EnvironmentDefinition { ProjectId = input.ProjectId, Name = input.Name.Trim(), VariablesJson = input.VariablesJson };
        db.Environments.Add(item); await db.SaveChangesAsync(ct); return Ok(item);
    }
    [HttpDelete("{id:guid}")] public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    { var item = await db.Environments.FindAsync([id], ct); if (item is null) return NotFound(); db.Environments.Remove(item); await db.SaveChangesAsync(ct); return NoContent(); }
}

[ApiController, Route("api/workflows")]
public sealed class WorkflowsController(AppDbContext db) : ControllerBase
{
    [HttpGet] public Task<List<ApiWorkflow>> Get(CancellationToken ct) => db.Workflows.AsNoTracking().OrderBy(x => x.Name).ToListAsync(ct);
    [HttpPost] public async Task<IActionResult> Create(ApiWorkflow input, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(input.Name)) return BadRequest("Workflow name is required.");
        if (!await db.Projects.AnyAsync(x => x.Id == input.ProjectId, ct)) return BadRequest("ProjectId must refer to an existing project.");
        var item = new ApiWorkflow { ProjectId = input.ProjectId, Name = input.Name.Trim() };
        db.Workflows.Add(item); await db.SaveChangesAsync(ct); return Ok(item);
    }
    [HttpDelete("{id:guid}")] public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    { var item = await db.Workflows.FindAsync([id], ct); if (item is null) return NotFound(); db.Workflows.Remove(item); await db.SaveChangesAsync(ct); return NoContent(); }
}

[ApiController, Route("api/tests")]
public sealed class TestsController(AppDbContext db) : ControllerBase
{
    [HttpGet] public Task<List<TestDefinition>> Get(CancellationToken ct) => db.Tests.AsNoTracking().OrderBy(x => x.Name).ToListAsync(ct);
    [HttpPost] public async Task<IActionResult> Create(TestDefinition input, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(input.Name)) return BadRequest("Test name is required.");
        if (!await db.Projects.AnyAsync(x => x.Id == input.ProjectId, ct)) return BadRequest("ProjectId must refer to an existing project.");
        if (!await db.Requests.AnyAsync(x => x.Id == input.RequestId, ct)) return BadRequest("RequestId must refer to an existing request.");
        try { System.Text.Json.JsonDocument.Parse(input.AssertionsJson); } catch (System.Text.Json.JsonException) { return BadRequest("AssertionsJson must be valid JSON."); }
        var item = new TestDefinition { ProjectId = input.ProjectId, RequestId = input.RequestId, Name = input.Name.Trim(), AssertionsJson = input.AssertionsJson };
        db.Tests.Add(item); await db.SaveChangesAsync(ct); return Ok(item);
    }
    [HttpDelete("{id:guid}")] public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    { var item = await db.Tests.FindAsync([id], ct); if (item is null) return NotFound(); db.Tests.Remove(item); await db.SaveChangesAsync(ct); return NoContent(); }
}
