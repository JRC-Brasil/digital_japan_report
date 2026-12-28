# Graph Report - backend  (2026-12-28)

## Corpus Check
- 52 files · ~19,850 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 3, .prod 1, .ini 1)

## Summary
- 1018 nodes · 1669 edges · 73 communities (29 shown, 44 thin omitted)
- Extraction: 88% EXTRACTED · 12% INFERRED · 0% AMBIGUOUS · INFERRED: 204 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `17341f15`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- CollaboratorRepository
- CollaboratorService
- conftest.py
- TestMachineController
- TestJwtContract
- RegisterView
- core/repositories.py
- test_date_fields.py
- TestReportExportContract
- core/admin.py
- core/serializers.py
- reports/controllers.py
- test_dependent_entities.py
- TestDependentEntitiesContract
- Report
- BaseController
- Software
- settings.py
- TestCollaboratorController
- ReportRepository
- accounts/apps.py
- AntiVirus
- core/controllers.py
- MachineController
- BaseRepository
- TestValidationAndErrorContract
- TestSoftDeleteAndConstraintsContract
- _request
- DataDestroyed
- ServerErpAccess
- BaseService
- TestSearchAndOrderingContract
- TestResourceListContract
- PenDrive
- filters.py
- CollaboratorListSerializer
- MachineListSerializer
- TestDashboardStatsContract
- test_api_contract.py
- CollaboratorController
- Wifi
- Server
- django_db
- CollaboratorMachine
- EmailRepository
- TestHealthAndAuthContract
- core/services.py
- _create_software
- MachineDetailSerializer
- AntiVirusRepository
- CellphoneRepository
- PenDriveRepository
- SoftwareRepository
- WifiRepository
- ServerRepository
- ServerAccessRepository
- ServerErpAccessRepository
- _create_collaborator
- TestFiltersContract
- auth_tokens
- django_db
- TestHealthzContract
- TestNotFoundContract
- .test_query_params_are_accepted
- SoftDeleteManager

## God Nodes (most connected - your core abstractions)
1. `Collaborator` - 30 edges
2. `Machine` - 27 edges
3. `Email` - 24 edges
4. `Software` - 23 edges
5. `BaseRepository` - 22 edges
6. `AntiVirus` - 21 edges
7. `CollaboratorMachine` - 20 edges
8. `BaseModel` - 19 edges
9. `ServerAccess` - 19 edges
10. `BaseService` - 19 edges

## Surprising Connections (you probably didn't know these)
- `collaborator()` --uses--> `Collaborator`  [INFERRED]
  packages/backend/conftest.py → packages/backend/core/models.py
- `machine()` --uses--> `Machine`  [INFERRED]
  packages/backend/conftest.py → packages/backend/core/models.py
- `software()` --uses--> `Software`  [INFERRED]
  packages/backend/conftest.py → packages/backend/core/models.py
- `email()` --uses--> `Email`  [INFERRED]
  packages/backend/conftest.py → packages/backend/core/models.py
- `cellphone()` --uses--> `Cellphone`  [INFERRED]
  packages/backend/conftest.py → packages/backend/core/models.py

## Import Cycles
- None detected.

## Communities (73 total, 44 thin omitted)

### Community 0 - "CollaboratorRepository"
Cohesion: 0.05
Nodes (6): DashboardStatsView, CollaboratorRepository, MachineRepository, DashboardService, TestCollaboratorRepository, TestMachineRepository

### Community 1 - "CollaboratorService"
Cohesion: 0.06
Nodes (4): CollaboratorMachineRepository, CollaboratorService, MachineService, TestCollaboratorService

### Community 2 - "conftest.py"
Cohesion: 0.07
Nodes (19): admin_api_client(), admin_user(), antivirus(), api_client(), cellphone(), collaborator(), data_destroyed(), email() (+11 more)

### Community 3 - "TestMachineController"
Cohesion: 0.06
Nodes (4): _machine_payload(), TestMachineController, TestMachineExtrasContract, TestSoftwareController

### Community 5 - "RegisterView"
Cohesion: 0.07
Nodes (7): RegisterView, UserView, RegisterSerializer, Meta, UserSerializer, Meta, AuthService

### Community 6 - "core/repositories.py"
Cohesion: 0.12
Nodes (7): Collaborator, Meta, CollaboratorSoftware, Meta, Email, Machine, Meta

### Community 7 - "test_date_fields.py"
Cohesion: 0.08
Nodes (7): _collaborator_payload(), _machine_payload(), _software_payload(), TestCollaboratorDateRoundTrip, TestDateFieldRejectsDatetime, TestMachineDateRoundTrip, TestSoftwareDateRoundTrip

### Community 8 - "TestReportExportContract"
Cohesion: 0.06
Nodes (3): TestReportExportContract, TestReportGenerateContract, TestReportListContract

### Community 9 - "core/admin.py"
Cohesion: 0.09
Nodes (15): healthz(), AntiVirusAdmin, CellphoneAdmin, CollaboratorAdmin, CollaboratorMachineAdmin, CollaboratorSoftwareAdmin, DataDestroyedAdmin, EmailAdmin (+7 more)

### Community 10 - "core/serializers.py"
Cohesion: 0.10
Nodes (16): AntiVirusSerializer, Meta, BaseSerializer, Meta, CellphoneSerializer, Meta, CollaboratorMachineSerializer, Meta (+8 more)

### Community 11 - "reports/controllers.py"
Cohesion: 0.11
Nodes (4): ReportExportView, ReportGenerateView, ReportListController, ReportService

### Community 12 - "test_dependent_entities.py"
Cohesion: 0.09
Nodes (11): _antivirus_payload(), _cellphone_payload(), _create_other_parent(), _data_destroyed_payload(), _email_payload(), _erp_access_payload(), _other_payload_for_filter(), _pen_drive_payload() (+3 more)

### Community 14 - "Report"
Cohesion: 0.11
Nodes (7): _create_report(), ReportAdmin, Report, Meta, ReportSerializer, Meta, _create_reports()

### Community 15 - "BaseController"
Cohesion: 0.11
Nodes (6): AntiVirusController, BaseController, EmailController, ServerAccessController, ServerAccessFilter, Meta

### Community 16 - "Software"
Cohesion: 0.12
Nodes (11): SoftwareController, SoftwareFilter, Meta, Software, Meta, SoftwareCreateSerializer, Meta, SoftwareDetailSerializer (+3 more)

### Community 20 - "accounts/apps.py"
Cohesion: 0.12
Nodes (3): AccountsConfig, CoreConfig, ReportsConfig

### Community 21 - "AntiVirus"
Cohesion: 0.13
Nodes (6): AntiVirus, Meta, BaseModel, Meta, Cellphone, TestQueryCountContract

### Community 22 - "core/controllers.py"
Cohesion: 0.18
Nodes (3): CellphoneController, CellphoneFilter, Meta

### Community 23 - "MachineController"
Cohesion: 0.14
Nodes (5): MachineController, MachineFilter, Meta, MachineCreateSerializer, Meta

### Community 28 - "DataDestroyed"
Cohesion: 0.20
Nodes (7): DataDestroyedController, DataDestroyedFilter, Meta, DataDestroyed, Meta, DataDestroyedSerializer, Meta

### Community 29 - "ServerErpAccess"
Cohesion: 0.20
Nodes (7): ServerErpAccessController, ServerErpAccessFilter, Meta, ServerErpAccess, Meta, ServerErpAccessSerializer, Meta

### Community 33 - "PenDrive"
Cohesion: 0.22
Nodes (6): PenDriveController, PenDriveFilter, Meta, PenDrive, PenDriveSerializer, Meta

### Community 34 - "filters.py"
Cohesion: 0.18
Nodes (6): AntiVirusFilter, Meta, CollaboratorFilter, Meta, EmailFilter, Meta

### Community 39 - "CollaboratorController"
Cohesion: 0.20
Nodes (5): CollaboratorController, CollaboratorCreateSerializer, Meta, CollaboratorDetailSerializer, Meta

### Community 40 - "Wifi"
Cohesion: 0.24
Nodes (6): WifiController, WifiFilter, Meta, Wifi, WifiSerializer, Meta

### Community 41 - "Server"
Cohesion: 0.24
Nodes (6): ServerController, ServerFilter, Meta, Server, ServerSerializer, Meta

### Community 42 - "django_db"
Cohesion: 0.22
Nodes (4): Migration, Migration, Migration, Migration

### Community 43 - "CollaboratorMachine"
Cohesion: 0.20
Nodes (3): CollaboratorMachine, Meta, TestCollaboratorDetailAndRelationsContract

### Community 44 - "EmailRepository"
Cohesion: 0.22
Nodes (3): CollaboratorSoftwareRepository, EmailRepository, EmailService

## Knowledge Gaps
- **44 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Collaborator` connect `core/repositories.py` to `CollaboratorRepository`, `CollaboratorService`, `conftest.py`, `TestMachineController`, `core/admin.py`, `core/serializers.py`, `test_dependent_entities.py`, `AntiVirus`, `core/controllers.py`, `MachineController`, `filters.py`, `CollaboratorListSerializer`, `TestDashboardStatsContract`, `CollaboratorController`, `_create_collaborator`?**
  _High betweenness centrality (0.107) - this node is a cross-community bridge._
- **Are the 13 inferred relationships involving `Collaborator` (e.g. with `collaborator()` and `CollaboratorController`) actually correct?**
  _`Collaborator` has 13 INFERRED edges - model-reasoned connections that need verification._
- **Should `CollaboratorRepository` be split into smaller, more focused modules?**
  _Cohesion score 0.04875886524822695 - nodes in this community are weakly interconnected._
- **Why does `Machine` connect `core/repositories.py` to `CollaboratorRepository`, `conftest.py`, `TestMachineController`, `core/admin.py`, `core/serializers.py`, `test_dependent_entities.py`, `AntiVirus`, `core/controllers.py`, `MachineController`, `TestSearchAndOrderingContract`, `filters.py`, `MachineListSerializer`, `TestDashboardStatsContract`, `MachineDetailSerializer`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **Are the 11 inferred relationships involving `Machine` (e.g. with `machine()` and `MachineController`) actually correct?**
  _`Machine` has 11 INFERRED edges - model-reasoned connections that need verification._
- **Should `CollaboratorService` be split into smaller, more focused modules?**
  _Cohesion score 0.06236786469344609 - nodes in this community are weakly interconnected._
- **Why does `Software` connect `Software` to `conftest.py`, `TestMachineController`, `core/repositories.py`, `core/admin.py`, `core/serializers.py`, `AntiVirus`, `core/controllers.py`, `filters.py`, `CollaboratorMachine`, `_create_software`, `SoftwareRepository`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._