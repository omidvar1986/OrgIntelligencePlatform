from django.urls import path
from .views import (
    GraphDataView, SmartMentionView, TeamListView, TeamDetailView, 
    PersonProfileView, HealthCheckView, AdminPersonView, AdminTeamView, 
    BulkImportView, FocusedSearchView, SearchSuggestionsView, 
    NodeManagementView, NodeDetailsView, OrganizationStructureView,
    AssignTeamView, RemoveTeamRelationshipView, RelationshipManagementView, RelationshipDetailView,
    AdminOptionsView, AdminNodesView, AdminNodeCreateView, ClearDatabaseView, MigrateToDirectoryView,
    SeedDirectoryDataView
)

urlpatterns = [
    path('health/', HealthCheckView.as_view(), name='health-check'),
    path('graph/structure/', GraphDataView.as_view(), name='graph-structure'),
    path('graph/search/', FocusedSearchView.as_view(), name='focused-search'),
    path('graph/node/<int:pk>/', NodeDetailsView.as_view(), name='node-details'),
    path('search/suggestions/', SearchSuggestionsView.as_view(), name='search-suggestions'),
    path('intelligence/mention/', SmartMentionView.as_view(), name='smart-mention'),
    path('teams/', TeamListView.as_view(), name='team-list'),
    path('teams/<str:name>/', TeamDetailView.as_view(), name='team-detail'),
    path('people/<str:email>/', PersonProfileView.as_view(), name='person-profile'),
    path('admin/person/', AdminPersonView.as_view(), name='admin-person'),
    path('admin/team/', AdminTeamView.as_view(), name='admin-team'),
    path('admin/options/', AdminOptionsView.as_view(), name='admin-options'),
    path('admin/nodes/', AdminNodesView.as_view(), name='admin-nodes'),
    path('admin/node/', AdminNodeCreateView.as_view(), name='admin-node-create'),
    path('import/people/', BulkImportView.as_view(), name='bulk-import'),
    path('manage/node/<int:pk>/', NodeManagementView.as_view(), name='node-management'),
    path('manage/relationship/', RelationshipManagementView.as_view(), name='relationship-management'),
    path('manage/relationship/<int:pk>/', RelationshipDetailView.as_view(), name='relationship-detail'),
    path('organization/structure/', OrganizationStructureView.as_view(), name='organization-structure'),
    path('organization/assign-team/', AssignTeamView.as_view(), name='assign-team'),
    path('organization/remove-team/', RemoveTeamRelationshipView.as_view(), name='remove-team'),
    path('admin/clear-data/', ClearDatabaseView.as_view(), name='clear-data'),
    path('admin/migrate-to-directory/', MigrateToDirectoryView.as_view(), name='migrate-to-directory'),
    path('admin/seed-directory-data/', SeedDirectoryDataView.as_view(), name='seed-directory-data'),
]
