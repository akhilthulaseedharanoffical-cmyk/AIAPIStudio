# AI API Studio — Complete Build

This repository contains the complete implementation baseline requested by the product specification.

## Run PostgreSQL
docker compose up -d postgres

## Backend
dotnet restore
dotnet run --project src/AIAPIStudio.API

## Frontend
cd frontend/AIAPIStudio.Web
npm install
npm run dev

## Default URLs
API: http://localhost:5000
Swagger: http://localhost:5000/swagger
Frontend: http://localhost:5173

## Database
Create/apply the first EF migration before using persistence in a fresh database:
dotnet ef migrations add InitialCreate --project src/AIAPIStudio.Infrastructure --startup-project src/AIAPIStudio.API
dotnet ef database update --project src/AIAPIStudio.Infrastructure --startup-project src/AIAPIStudio.API

## Important
The code is a full development baseline, not a claim of production certification. Production deployment should complete the security hardening listed in docs/SECURITY.md.
Kiro files are maintenance instructions only. They are not required to build the project.


## Feature documentation

See `docs/FEATURE_IMPLEMENTATION_GUIDE.md` for the combined roadmap and `docs/features/` for specifications, API contracts, security requirements, acceptance criteria, and current implementation status for each of the seven requested feature groups.

The Request Builder contains Params, Authorization, Headers, Body, Scripts, and Settings. The Import & Export page currently supports basic cURL parsing and first-operation OpenAPI JSON import. Review imported requests before saving or executing them.

## Current implementation caveats

This repository is a development baseline, not a production-ready security boundary. Workflow execution, full automated test runs, full OpenAPI/YAML import, backend credential encryption, and server-side secret resolution remain incomplete. Do not use production credentials until the security requirements in `docs/features/07-secure-environments-credentials.md` and `docs/SECURITY.md` are implemented and verified.
