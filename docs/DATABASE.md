# Database

PostgreSQL via EF Core/Npgsql.
Entities include users, organizations, workspaces, projects, collections, requests, environments, executions,
mappings, workflows, credentials, tests and audit events.

Before first production deployment create EF migrations:
dotnet ef migrations add InitialCreate --project src/AIAPIStudio.Infrastructure --startup-project src/AIAPIStudio.API
dotnet ef database update --project src/AIAPIStudio.Infrastructure --startup-project src/AIAPIStudio.API
