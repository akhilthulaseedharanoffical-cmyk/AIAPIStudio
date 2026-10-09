using AIAPIStudio.Domain;
using Microsoft.EntityFrameworkCore;

namespace AIAPIStudio.Infrastructure;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>(); public DbSet<Organization> Organizations => Set<Organization>();
    public DbSet<OrganizationMember> OrganizationMembers => Set<OrganizationMember>(); public DbSet<Workspace> Workspaces => Set<Workspace>();
    public DbSet<Project> Projects => Set<Project>(); public DbSet<ApiCollection> Collections => Set<ApiCollection>();
    public DbSet<ApiRequestDefinition> Requests => Set<ApiRequestDefinition>(); public DbSet<EnvironmentDefinition> Environments => Set<EnvironmentDefinition>();
    public DbSet<ApiExecution> Executions => Set<ApiExecution>(); public DbSet<MappingDefinition> Mappings => Set<MappingDefinition>();
    public DbSet<ApiWorkflow> Workflows => Set<ApiWorkflow>(); public DbSet<WorkflowNode> WorkflowNodes => Set<WorkflowNode>();
    public DbSet<WorkflowConnection> WorkflowConnections => Set<WorkflowConnection>(); public DbSet<WorkflowExecution> WorkflowExecutions => Set<WorkflowExecution>();
    public DbSet<Credential> Credentials => Set<Credential>(); public DbSet<TestDefinition> Tests => Set<TestDefinition>(); public DbSet<AuditEvent> AuditEvents => Set<AuditEvent>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<User>().HasIndex(x=>x.Email).IsUnique();
        b.Entity<OrganizationMember>().HasIndex(x=>new{x.OrganizationId,x.UserId}).IsUnique();
        b.Entity<ApiCollection>().HasOne<Project>().WithMany(x=>x.Collections).HasForeignKey(x=>x.ProjectId);
        b.Entity<ApiRequestDefinition>().HasOne<ApiCollection>().WithMany(x=>x.Requests).HasForeignKey(x=>x.ApiCollectionId);
        b.Entity<WorkflowNode>().HasOne<ApiWorkflow>().WithMany(x=>x.Nodes).HasForeignKey(x=>x.ApiWorkflowId);
        b.Entity<WorkflowConnection>().HasOne<ApiWorkflow>().WithMany(x=>x.Connections).HasForeignKey(x=>x.ApiWorkflowId);
    }
}