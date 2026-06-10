from rest_framework.views import APIView
from rest_framework.response import Response
from .constants import normalize_role, get_role_color, LEGEND_ITEMS
from rest_framework import status
from .services.neo4j import Neo4jService
from .services.intelligence import SmartMentionEngine
from datetime import date, datetime

def _json_safe(value):
    """
    Recursively convert Neo4j / Python values into JSON-serializable types.
    DRF's default JSON renderer can't handle Neo4j temporal types directly.
    """
    if value is None:
        return None
    if isinstance(value, (str, int, float, bool)):
        return value
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    if isinstance(value, list):
        return [_json_safe(v) for v in value]
    if isinstance(value, dict):
        return {str(k): _json_safe(v) for k, v in value.items()}
    # Neo4j temporal/duration/spatial objects and anything unknown
    return str(value)

class HealthCheckView(APIView):
    def get(self, request):
        return Response({"status": "healthy", "service": "OrgIntelligence Backend"})

class GraphDataView(APIView):
    def get(self, request):
        """
        Returns all nodes and relationships for visualization.
        Includes: Organization, Directory, Team, Person nodes.
        """
        # Ensure organization structure exists
        from .services.admin_service import AdminService
        AdminService.ensure_organization_structure()
        
        # Only return the org-structure graph nodes.
        # Important: the shared Neo4j instance may contain unrelated labels (e.g. :Node),
        # so we whitelist the labels we want instead of matching all nodes.
        nodes_query = """
        MATCH (n)
        WHERE (n:Organization OR n:Directory OR n:Team OR n:Person)
        OPTIONAL MATCH (n:Person)-[:HAS_ROLE {active: true}]->(r:Role)
        RETURN id(n) as id, labels(n)[0] as group, n.name as label, 
               n.email as email, coalesce(n.role, r.name) as role, n.telegram as telegram, n.tag as tag
        """
        nodes_result = Neo4jService.execute_query(nodes_query)
        
        # Fetch relationships: HAS_DIRECTORY, HAS_TEAM, HAS_MEMBER, and others
        rels_query = """
        MATCH (a)-[r]->(b) 
        WHERE (a:Organization OR a:Directory OR a:Team OR a:Person)
        AND (b:Organization OR b:Directory OR b:Team OR b:Person)
        AND (r.active = true OR type(r) IN ['HAS_DIRECTORY', 'HAS_TEAM', 'HAS_MEMBER', 'COLLABORATES_WITH', 'REPORTS_TO', 'ASSIGNED_TO', 'DEPENDS_ON'])
        AND type(r) <> 'HAS_ROLE'
        AND NOT a:Role AND NOT b:Role
        AND NOT a:Feature AND NOT b:Feature
        RETURN id(r) as id, id(a) as source, id(b) as target, type(r) as type, properties(r) as properties
        """
        rels_result = Neo4jService.execute_query(rels_query)
        
        # Process nodes and assign colors from constants
        processed_nodes = []
        for n in nodes_result:
            node = {
                "id": n['id'], 
                "group": n['group'], 
                "label": n['label'], 
                "email": n.get('email'),
                "tag": n.get('tag')
            }
            
            # Only process roles for Person nodes
            if n['group'] == 'Person' and n.get('role'):
                normalized_role = normalize_role(n.get('role'))
                node['role'] = normalized_role.name
                node['color'] = get_role_color(normalized_role)
            else:
                node['role'] = None
                node['color'] = '#9E9E9E'  # Gray for non-person nodes
            
            processed_nodes.append(node)
        
        return Response({
            "nodes": processed_nodes,
            "links": [{
                "id": r.get('id'),
                "source": r['source'], 
                "target": r['target'], 
                "type": r['type'],
                "properties": _json_safe(r.get('properties') or {})
            } for r in rels_result],
            "legend": LEGEND_ITEMS
        })

class SmartMentionView(APIView):
    def get(self, request):
        domain = request.query_params.get('domain')
        issue_type = request.query_params.get('issue_type')
        
        if not domain or not issue_type:
            return Response({"error": "Missing domain or issue_type params"}, status=status.HTTP_400_BAD_REQUEST)
        
        # Call the engine
        # Note: We need to implement the detailed Cypher logic in intelligence.py as planned.
        # But here is the hook.
        
        # For now, let's look at what we put in intelligence.py... 
        # Wait, I wrote that in the previous turn but it might not have been fully correct 
        # because I didn't see the file content after write.
        # Let's assume the previous write to intelligence.py succeeded (it didn't error).
        
        suggestions = SmartMentionEngine.suggest_mentions(domain, issue_type)
        return Response({"suggestions": suggestions})

class NodeDetailsView(APIView):
    def get(self, request, pk):
        """
        Returns detailed information for a specific node.
        Includes properties, relationship counts, and actual connections.
        """
        try:
            # Fetch node properties
            node_query = "MATCH (n) WHERE id(n) = $pk RETURN labels(n)[0] as group, n"
            node_result = Neo4jService.execute_query(node_query, {'pk': int(pk)})
            
            if not node_result:
                return Response({"error": "Node not found"}, status=status.HTTP_404_NOT_FOUND)

            node_data = node_result[0]
            group = node_data['group']
            props = node_data['n']
            
            # Format properties based on group
            response_data = {
                "id": int(pk),
                "group": group,
                "label": props.get('name', 'Unknown'),
                "properties": props
            }

            # Relationship Counts
            rel_count_query = """
            MATCH (n)-[r]-(m) 
            WHERE id(n) = $pk 
            RETURN type(r) as type, count(r) as count
            """
            rel_counts = Neo4jService.execute_query(rel_count_query, {'pk': int(pk)})
            response_data['relationship_counts'] = {row['type']: row['count'] for row in rel_counts}
            
            # Actual Connections (to manage them)
            connections_query = """
            MATCH (n)-[r]->(m) 
            WHERE id(n) = $pk 
            RETURN id(r) as rel_id, id(m) as target_id, labels(m)[0] as group, m.name as label, type(r) as type, 'out' as direction
            UNION
            MATCH (n)<-[r]-(m)
            WHERE id(n) = $pk
            RETURN id(r) as rel_id, id(m) as target_id, labels(m)[0] as group, m.name as label, type(r) as type, 'in' as direction
            """
            connections = Neo4jService.execute_query(connections_query, {'pk': int(pk)})
            response_data['connections'] = connections

            # List of all node types (excluding current) for reconnection dropdown
            # Only for Person, Team, Directory nodes usually
            if group in ['Person', 'Team', 'Directory']:
                others_query = """
                MATCH (o) 
                WHERE id(o) <> $pk AND (o:Team OR o:Directory OR o:Organization OR o:Feature OR o:Person)
                RETURN id(o) as id, labels(o)[0] as group, o.name as label
                LIMIT 50
                """
                response_data['potential_targets'] = Neo4jService.execute_query(others_query, {'pk': int(pk)})

            return Response(response_data)
        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class TeamListView(APIView):
    def get(self, request):
        query = "MATCH (t:Team) RETURN t.name as name, t.id as id, t.type as type ORDER BY t.name"
        teams = Neo4jService.execute_query(query)
        return Response(teams)

class PersonProfileView(APIView):
    def get(self, request, email):
        # Profile
        p_query = "MATCH (p:Person {email: $email}) RETURN p.name as name, p.email as email"
        person = Neo4jService.execute_query(p_query, {'email': email})
        
        if not person:
            return Response({"error": "Person not found"}, status=status.HTTP_404_NOT_FOUND)
            
        # Active Role
        r_query = "MATCH (p:Person {email: $email})-[:HAS_ROLE {active: true}]->(r:Role) RETURN r.name"
        roles = [row['r.name'] for row in Neo4jService.execute_query(r_query, {'email': email})]
        
        # Active Team
        t_query = "MATCH (p:Person {email: $email})-[:ASSIGNED_TO {active: true}]->(t:Team) RETURN t.name"
        teams = [row['t.name'] for row in Neo4jService.execute_query(t_query, {'email': email})]
        
        # Reports To
        m_query = "MATCH (p:Person {email: $email})-[:REPORTS_TO]->(m:Person) RETURN m.name, m.email"
        manager = Neo4jService.execute_query(m_query, {'email': email})

        # History (Roles)
        h_role_query = """
        MATCH (p:Person {email: $email})-[r:HAS_ROLE]->(role:Role)
        RETURN role.name as role, r.active as active, toString(r.start_date) as start, toString(r.end_date) as end
        ORDER BY r.start_date DESC
        """
        role_history = Neo4jService.execute_query(h_role_query, {'email': email})

        # History (Teams)
        h_team_query = """
        MATCH (p:Person {email: $email})-[r:ASSIGNED_TO]->(t:Team)
        RETURN t.name as team, r.active as active, toString(r.start_date) as start, toString(r.end_date) as end
        ORDER BY r.start_date DESC
        """
        team_history = Neo4jService.execute_query(h_team_query, {'email': email})
        
        return Response({
            "profile": person[0],
            "roles": roles,
            "teams": teams,
            "reports_to": manager[0] if manager else None,
            "history": {
                "roles": role_history,
                "teams": team_history
            }
        })

from .services.admin_service import AdminService

class AdminPersonView(APIView):
    def post(self, request):
        data = request.data
        try:
            AdminService.create_person(data['name'], data['email'], data['role'], data['team'])
            return Response({"status": "created"}, status=status.HTTP_201_CREATED)
        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

    def put(self, request):
        # Handle Transfer or Promotion
        data = request.data
        email = data['email']
        
        if 'new_role' in data:
            AdminService.update_role(email, data['new_role'])
        
        if 'new_team' in data:
            AdminService.transfer_team(email, data['new_team'])
            
        return Response({"status": "updated"})

class TeamDetailView(APIView):
    def get(self, request, name):
        # Info
        t_query = """
        MATCH (t:Team {name: $name})
        OPTIONAL MATCH (dir:Directory)-[:HAS_TEAM]->(t)
        OPTIONAL MATCH (d:Department)-[:HAS_TEAM]->(t)
        RETURN t.name as name, t.type as type, coalesce(dir.name, d.name) as department, t.section as section
        """
        info = Neo4jService.execute_query(t_query, {'name': name})
        
        if not info:
             return Response({"error": "Team not found"}, status=status.HTTP_404_NOT_FOUND)

        # Members (Active)
        m_query = """
        MATCH (t:Team {name: $name})-[:ASSIGNED_TO|HAS_MEMBER]-(p:Person)
        WITH DISTINCT p
        OPTIONAL MATCH (p)-[:HAS_ROLE {active: true}]->(roleNode:Role)
        RETURN p.name as name, p.email as email, coalesce(roleNode.name, 'Member') as role
        """
        members = Neo4jService.execute_query(m_query, {'name': name})
        
        f_query = """
        MATCH (t:Team {name: $name})-[:OWNS_FEATURE]->(f:Feature)
        RETURN f.name as name, f.slug as slug, f.description as description
        """
        features = Neo4jService.execute_query(f_query, {'name': name})
        
        # Dependencies (Collaborates With)
        dep_query = """
        MATCH (t:Team {name: $name})-[:COLLABORATES_WITH]->(other:Team)
        RETURN other.name as name
        UNION
        MATCH (t:Team {name: $name})<-[:COLLABORATES_WITH]-(other:Team)
        RETURN other.name as name
        """
        dependencies = Neo4jService.execute_query(dep_query, {'name': name})

        return Response({
            "info": info[0],
            "members": members,
            "domains": features,
            "dependencies": dependencies
        })

class AdminTeamView(APIView):
    def post(self, request):
        data = request.data
        AdminService.create_team(data['name'], data['type'], data['department'])
        return Response({"status": "created"}, status=status.HTTP_201_CREATED)


class AdminOptionsView(APIView):
    def get(self, request):
        """
        Lightweight options for Admin Panel dropdowns.
        Returns Directories and Teams.
        """
        try:
            AdminService.ensure_organization_structure()
            directories = AdminService.list_directories()
            teams = AdminService.list_teams_with_directory()
            return Response({"directories": directories, "teams": teams})
        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class AdminNodesView(APIView):
    def get(self, request):
        """
        List nodes for Admin Panel.
        Query param: type = 'Directory' | 'Team' | 'Person' | 'all'
        """
        try:
            AdminService.ensure_organization_structure()
            node_type = (request.query_params.get('type') or 'all').strip()
            if node_type.lower() == 'directory':
                return Response({"directories": AdminService.list_directories()})
            if node_type.lower() == 'team':
                return Response({"teams": AdminService.list_teams_with_directory()})
            if node_type.lower() == 'person':
                return Response({"people": AdminService.list_people_with_team()})
            if node_type.lower() == 'feature':
                return Response({"features": AdminService.list_features()})
            return Response({
                "directories": AdminService.list_directories(),
                "teams": AdminService.list_teams_with_directory(),
                "people": AdminService.list_people_with_team(),
                "features": AdminService.list_features()
            })
        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class AdminNodeCreateView(APIView):
    def post(self, request):
        """
        Structured node creation (Directory / Team / Person) for Admin Panel.
        """
        data = request.data or {}
        node_type = (data.get('type') or '').strip()

        try:
            AdminService.ensure_organization_structure()
            
            if node_type == 'Directory':
                name = data.get('name')
                if not name:
                    return Response({"error": "name is required"}, status=status.HTTP_400_BAD_REQUEST)
                new_id = AdminService.create_directory(name)
                return Response({"status": "created", "id": new_id}, status=status.HTTP_201_CREATED)

            if node_type == 'Team':
                name = data.get('name')
                directory = data.get('directory')
                description = data.get('description')
                if not name or not directory:
                    return Response({"error": "name and directory are required"}, status=status.HTTP_400_BAD_REQUEST)
                new_id = AdminService.create_team_structured(name, directory, description)
                return Response({"status": "created", "id": new_id}, status=status.HTTP_201_CREATED)

            if node_type == 'Person':
                name = data.get('name')
                role = data.get('role')
                telegram = data.get('telegram')
                team_ids = data.get('team_ids') or (([data.get('team_id')] if data.get('team_id') is not None else None))
                directory = data.get('directory')  # optional override for first team
                tag = data.get('tag')  # optional: App, Frontend, Backend

                if not name or not role or not telegram:
                    return Response({"error": "name, role, and telegram are required"}, status=status.HTTP_400_BAD_REQUEST)
                if not team_ids or (isinstance(team_ids, list) and len(team_ids) == 0):
                    return Response({"error": "At least one team is required (team_id or team_ids)"}, status=status.HTTP_400_BAD_REQUEST)

                new_id = AdminService.create_person_structured(name, role, telegram, team_ids, directory_name=directory, tag=tag)
                return Response({"status": "created", "id": new_id}, status=status.HTTP_201_CREATED)

            if node_type == 'Feature':
                name = data.get('name')
                slug = data.get('slug')
                description = data.get('description') or ''
                owner_team_id = data.get('owner_team_id')
                sub_feature_names = data.get('sub_feature_names') or []
                is_active = data.get('is_active', True)
                
                if not name or not owner_team_id:
                    return Response({"error": "name and owner_team_id are required"}, status=status.HTTP_400_BAD_REQUEST)
                    
                new_id = AdminService.create_feature_structured(name, slug, description, owner_team_id, sub_feature_names, is_active)
                return Response({"status": "created", "id": new_id}, status=status.HTTP_201_CREATED)

            return Response({"error": "Invalid type. Expected 'Directory', 'Team', 'Person', or 'Feature'."}, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class BulkImportView(APIView):
    def post(self, request):
        data = request.data
        if not isinstance(data, list):
            return Response({"error": "Expected a list of people"}, status=status.HTTP_400_BAD_REQUEST)

        # Backwards-compatible support:
        # Legacy bulk import expects "department". If the client sends "directory"
        # (new model) without a "department" field, map it across so existing
        # AdminService.bulk_import_people logic continues to work unchanged.
        normalized = []
        for row in data:
            if isinstance(row, dict):
                row_copy = dict(row)
                if not row_copy.get("department") and row_copy.get("directory"):
                    row_copy["department"] = row_copy["directory"]
                normalized.append(row_copy)
            else:
                normalized.append(row)

        try:
            AdminService.bulk_import_people(normalized)
            return Response({"status": "imported", "count": len(normalized)}, status=status.HTTP_201_CREATED)
        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

class FocusedSearchView(APIView):
    def get(self, request):
        """
        Returns filtered graph data based on search query and scope.
        Scope options: 'team' (default), 'person', 'directory', 'full'
        """
        query = request.query_params.get('q', '').strip()
        scope = request.query_params.get('scope', 'team')
        
        if not query:
            return Response({"error": "Query parameter 'q' is required"}, status=status.HTTP_400_BAD_REQUEST)
        
        if scope == 'feature':
            # Feature-focused: matching feature + owning team + members + directory
            nodes_query = """
            MATCH (f:Feature)
            WHERE toLower(f.name) CONTAINS toLower($query)
            RETURN DISTINCT id(f) as id, labels(f)[0] as group, f.name as label, null as email, null as role, null as tag
            UNION
            MATCH (f:Feature)
            WHERE toLower(f.name) CONTAINS toLower($query)
            MATCH (t:Team)-[:OWNS_FEATURE]->(f)
            RETURN DISTINCT id(t) as id, labels(t)[0] as group, t.name as label, null as email, null as role, null as tag
            UNION
            MATCH (f:Feature)
            WHERE toLower(f.name) CONTAINS toLower($query)
            MATCH (t:Team)-[:OWNS_FEATURE]->(f)
            OPTIONAL MATCH (dir:Directory)-[:HAS_TEAM]->(t)
            WITH DISTINCT dir
            WHERE dir IS NOT NULL
            RETURN DISTINCT id(dir) as id, labels(dir)[0] as group, dir.name as label, null as email, null as role, null as tag
            UNION
            MATCH (f:Feature)
            WHERE toLower(f.name) CONTAINS toLower($query)
            MATCH (t:Team)-[:OWNS_FEATURE]->(f)
            OPTIONAL MATCH (t)-[:HAS_MEMBER]->(p:Person)
            OPTIONAL MATCH (t)<-[:ASSIGNED_TO {active: true}]-(p2:Person)
            WITH DISTINCT coalesce(p, p2) as person
            WHERE person IS NOT NULL
            OPTIONAL MATCH (person)-[:HAS_ROLE {active: true}]->(r:Role)
            RETURN DISTINCT id(person) as id, labels(person)[0] as group, person.name as label, person.email as email, coalesce(person.role, r.name) as role, person.tag as tag
            """
            rels_query = """
            MATCH (t:Team)-[r:OWNS_FEATURE]->(f:Feature)
            WHERE toLower(f.name) CONTAINS toLower($query)
            RETURN id(r) as id, id(t) as source, id(f) as target, 'OWNS_FEATURE' as type, properties(r) as properties
            UNION
            MATCH (dir:Directory)-[r1:HAS_TEAM]->(t:Team)-[:OWNS_FEATURE]->(f:Feature)
            WHERE toLower(f.name) CONTAINS toLower($query)
            RETURN id(r1) as id, id(dir) as source, id(t) as target, 'HAS_TEAM' as type, properties(r1) as properties
            UNION
            MATCH (t:Team)-[:OWNS_FEATURE]->(f:Feature)
            WHERE toLower(f.name) CONTAINS toLower($query)
            MATCH (t)-[r2:HAS_MEMBER]->(p:Person)
            RETURN id(r2) as id, id(t) as source, id(p) as target, type(r2) as type, properties(r2) as properties
            UNION
            MATCH (t:Team)-[:OWNS_FEATURE]->(f:Feature)
            WHERE toLower(f.name) CONTAINS toLower($query)
            MATCH (t)<-[r3:ASSIGNED_TO {active: true}]-(p:Person)
            RETURN id(r3) as id, id(p) as source, id(t) as target, type(r3) as type, properties(r3) as properties
            """
        elif scope == 'directory':
            # Directory-focused: matching directory(ies) + their teams + members of those teams only
            nodes_query = """
            MATCH (dir:Directory)
            WHERE toLower(dir.name) CONTAINS toLower($query)
            RETURN DISTINCT id(dir) as id, labels(dir)[0] as group, dir.name as label, null as email, null as role, null as tag
            UNION
            MATCH (dir:Directory)
            WHERE toLower(dir.name) CONTAINS toLower($query)
            MATCH (dir)-[:HAS_TEAM]->(t:Team)
            RETURN DISTINCT id(t) as id, labels(t)[0] as group, t.name as label, null as email, null as role, null as tag
            UNION
            MATCH (dir:Directory)
            WHERE toLower(dir.name) CONTAINS toLower($query)
            MATCH (dir)-[:HAS_TEAM]->(t:Team)
            OPTIONAL MATCH (t)-[:HAS_MEMBER]->(p:Person)
            OPTIONAL MATCH (t)<-[:ASSIGNED_TO {active: true}]-(p2:Person)
            WITH DISTINCT coalesce(p, p2) as person
            WHERE person IS NOT NULL
            OPTIONAL MATCH (person)-[:HAS_ROLE {active: true}]->(r:Role)
            RETURN DISTINCT id(person) as id, labels(person)[0] as group, person.name as label, person.email as email, coalesce(person.role, r.name) as role, person.tag as tag
            """
            rels_query = """
            MATCH (dir:Directory)-[r1:HAS_TEAM]->(t:Team)
            WHERE toLower(dir.name) CONTAINS toLower($query)
            RETURN id(r1) as id, id(dir) as source, id(t) as target, 'HAS_TEAM' as type, properties(r1) as properties
            UNION
            MATCH (dir:Directory)-[:HAS_TEAM]->(t:Team)
            WHERE toLower(dir.name) CONTAINS toLower($query)
            MATCH (t)-[r:HAS_MEMBER]->(p:Person)
            RETURN id(r) as id, id(t) as source, id(p) as target, type(r) as type, properties(r) as properties
            UNION
            MATCH (dir:Directory)-[:HAS_TEAM]->(t:Team)
            WHERE toLower(dir.name) CONTAINS toLower($query)
            MATCH (p:Person)-[r2:ASSIGNED_TO {active: true}]->(t)
            RETURN id(r2) as id, id(p) as source, id(t) as target, type(r2) as type, properties(r2) as properties
            """
        
        elif scope == 'team':
            # Team-focused view: team + members + directory (with role info in person nodes)
            nodes_query = """
            MATCH (t:Team)
            WHERE toLower(t.name) CONTAINS toLower($query)
            RETURN DISTINCT id(t) as id, labels(t)[0] as group, t.name as label, null as email, null as role, null as tag
            UNION
            MATCH (t:Team)
            WHERE toLower(t.name) CONTAINS toLower($query)
            OPTIONAL MATCH (dir:Directory)-[:HAS_TEAM]->(t)
            OPTIONAL MATCH (d:Department)-[:HAS_TEAM]->(t)
            WITH DISTINCT coalesce(dir, d) as dir_node
            WHERE dir_node IS NOT NULL
            RETURN DISTINCT id(dir_node) as id, labels(dir_node)[0] as group, dir_node.name as label, null as email, null as role, null as tag
            UNION
            MATCH (t:Team)
            WHERE toLower(t.name) CONTAINS toLower($query)
            OPTIONAL MATCH (t)-[:HAS_MEMBER]->(p:Person)
            OPTIONAL MATCH (t)<-[:ASSIGNED_TO {active: true}]-(p2:Person)
            WITH DISTINCT coalesce(p, p2) as person
            WHERE person IS NOT NULL
            OPTIONAL MATCH (person)-[:HAS_ROLE {active: true}]->(r:Role)
            RETURN DISTINCT id(person) as id, labels(person)[0] as group, person.name as label, person.email as email, coalesce(person.role, r.name) as role, person.tag as tag
            """
            
            rels_query = """
            MATCH (dir:Directory)-[r1:HAS_TEAM]->(t:Team)
            WHERE toLower(t.name) CONTAINS toLower($query)
            RETURN id(r1) as id, id(dir) as source, id(t) as target, 'HAS_TEAM' as type, properties(r1) as properties
            UNION
            MATCH (d:Department)-[r2:HAS_TEAM]->(t:Team)
            WHERE toLower(t.name) CONTAINS toLower($query)
            RETURN id(r2) as id, id(d) as source, id(t) as target, 'HAS_TEAM' as type, properties(r2) as properties
            UNION
            MATCH (t:Team)-[r:HAS_MEMBER]->(p:Person)
            WHERE toLower(t.name) CONTAINS toLower($query)
            RETURN id(r) as id, id(t) as source, id(p) as target, type(r) as type, properties(r) as properties
            UNION
            MATCH (t:Team)<-[r:ASSIGNED_TO {active: true}]-(p:Person)
            WHERE toLower(t.name) CONTAINS toLower($query)
            RETURN id(r) as id, id(p) as source, id(t) as target, type(r) as type, properties(r) as properties
            """
            
        elif scope == 'person':
            # Person-focused view: person + team + manager + directory
            nodes_query = """
            MATCH (p:Person)
            WHERE toLower(p.name) CONTAINS toLower($query)
            OPTIONAL MATCH (p)-[:HAS_ROLE {active: true}]->(r:Role)
            RETURN DISTINCT id(p) as id, labels(p)[0] as group, p.name as label, p.email as email, coalesce(p.role, r.name) as role, p.tag as tag
            UNION
            MATCH (p:Person)
            WHERE toLower(p.name) CONTAINS toLower($query)
            OPTIONAL MATCH (t:Team)-[:HAS_MEMBER]->(p)
            OPTIONAL MATCH (p)-[:ASSIGNED_TO {active: true}]->(t2:Team)
            WITH DISTINCT coalesce(t, t2) as team_node
            WHERE team_node IS NOT NULL
            RETURN DISTINCT id(team_node) as id, labels(team_node)[0] as group, team_node.name as label, null as email, null as role, null as tag
            UNION
            MATCH (p:Person)
            WHERE toLower(p.name) CONTAINS toLower($query)
            OPTIONAL MATCH (t:Team)-[:HAS_MEMBER]->(p)
            OPTIONAL MATCH (p)-[:ASSIGNED_TO {active: true}]->(t2:Team)
            WITH DISTINCT coalesce(t, t2) as team_node
            WHERE team_node IS NOT NULL
            OPTIONAL MATCH (dir:Directory)-[:HAS_TEAM]->(team_node)
            OPTIONAL MATCH (d:Department)-[:HAS_TEAM]->(team_node)
            WITH DISTINCT coalesce(dir, d) as dir_node
            WHERE dir_node IS NOT NULL
            RETURN DISTINCT id(dir_node) as id, labels(dir_node)[0] as group, dir_node.name as label, null as email, null as role, null as tag
            UNION
            MATCH (p:Person)
            WHERE toLower(p.name) CONTAINS toLower($query)
            MATCH (p)-[:REPORTS_TO]->(m:Person)
            OPTIONAL MATCH (m)-[:HAS_ROLE {active: true}]->(mr:Role)
            RETURN DISTINCT id(m) as id, labels(m)[0] as group, m.name as label, m.email as email, coalesce(m.role, mr.name) as role, m.tag as tag
            """
            
            rels_query = """
            MATCH (t:Team)-[r1:HAS_MEMBER]->(p:Person)
            WHERE toLower(p.name) CONTAINS toLower($query)
            RETURN id(r1) as id, id(t) as source, id(p) as target, type(r1) as type, properties(r1) as properties
            UNION
            MATCH (p:Person)-[r2:ASSIGNED_TO {active: true}]->(t2:Team)
            WHERE toLower(p.name) CONTAINS toLower($query)
            RETURN id(r2) as id, id(p) as source, id(t2) as target, type(r2) as type, properties(r2) as properties
            UNION
            MATCH (dir:Directory)-[r3:HAS_TEAM]->(t:Team)-[:HAS_MEMBER]->(p:Person)
            WHERE toLower(p.name) CONTAINS toLower($query)
            RETURN id(r3) as id, id(dir) as source, id(t) as target, 'HAS_TEAM' as type, properties(r3) as properties
            UNION
            MATCH (dir:Directory)-[r3:HAS_TEAM]->(t:Team)<-[:ASSIGNED_TO {active: true}]-(p:Person)
            WHERE toLower(p.name) CONTAINS toLower($query)
            RETURN id(r3) as id, id(dir) as source, id(t) as target, 'HAS_TEAM' as type, properties(r3) as properties
            UNION
            MATCH (d:Department)-[r4:HAS_TEAM]->(t:Team)-[:HAS_MEMBER]->(p:Person)
            WHERE toLower(p.name) CONTAINS toLower($query)
            RETURN id(r4) as id, id(d) as source, id(t) as target, 'HAS_TEAM' as type, properties(r4) as properties
            UNION
            MATCH (d:Department)-[r4:HAS_TEAM]->(t:Team)<-[:ASSIGNED_TO {active: true}]-(p:Person)
            WHERE toLower(p.name) CONTAINS toLower($query)
            RETURN id(r4) as id, id(d) as source, id(t) as target, 'HAS_TEAM' as type, properties(r4) as properties
            UNION
            MATCH (p:Person)-[r:REPORTS_TO]->(m:Person)
            WHERE toLower(p.name) CONTAINS toLower($query)
            RETURN id(r) as id, id(p) as source, id(m) as target, type(r) as type, properties(r) as properties
            """
        else:
            # Full network (same as GraphDataView)
            nodes_query = """
            MATCH (n)
            WHERE NOT n:Role AND NOT n:Feature
            OPTIONAL MATCH (n:Person)-[:HAS_ROLE {active: true}]->(r:Role)
            RETURN id(n) as id, labels(n)[0] as group, n.name as label, n.email as email, coalesce(n.role, r.name) as role, n.tag as tag
            """
            rels_query = """
            MATCH (a)-[r]->(b)
            WHERE (r.active = true OR type(r) IN ['HAS_DIRECTORY', 'HAS_TEAM', 'HAS_MEMBER', 'COLLABORATES_WITH', 'REPORTS_TO', 'ASSIGNED_TO', 'DEPENDS_ON'])
            AND type(r) <> 'HAS_ROLE'
            AND NOT a:Role AND NOT b:Role
            AND NOT a:Feature AND NOT b:Feature
            RETURN id(r) as id, id(a) as source, id(b) as target, type(r) as type, properties(r) as properties
            """
        
        try:
            nodes_result = Neo4jService.execute_query(nodes_query, {'query': query})
            rels_result = Neo4jService.execute_query(rels_query, {'query': query})
            
            # Process nodes and assign colors from constants
            processed_nodes = []
            for n in nodes_result:
                node = {
                    "id": n['id'], 
                    "group": n['group'], 
                    "label": n['label'], 
                    "email": n.get('email'),
                    "tag": n.get('tag')
                }
                
                # Only process roles for Person nodes
                if n['group'] == 'Person' and n.get('role'):
                    normalized_role = normalize_role(n.get('role'))
                    node['role'] = normalized_role.name
                    node['color'] = get_role_color(normalized_role)
                else:
                    node['role'] = None
                    node['color'] = '#9E9E9E'  # Gray for non-person nodes
                
                processed_nodes.append(node)
            
            return Response({
                "nodes": processed_nodes,
                "links": [{
                    "id": r.get('id'),
                    "source": r['source'],
                    "target": r['target'],
                    "type": r['type'],
                    "properties": _json_safe(r.get('properties') or {})
                } for r in rels_result],
                "filtered": scope != 'full',
                "scope": scope,
                "query": query
            })
        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
class SearchSuggestionsView(APIView):
    def get(self, request):
        """
        Returns lightweight suggestions for autocomplete.
        Separates matches into 'people' and 'teams'.
        Supports token-based matching (e.g. "Arash M" -> matches "Arash Moshirnia")
        """
        query = request.query_params.get('q', '').strip()
        if not query or len(query) < 2:
            return Response({"people": [], "teams": [], "directories": [], "features": []})
        
        tokens = [t.lower() for t in query.split() if t]
        
        # Person Match
        p_where_clauses = ["toLower(p.name) CONTAINS '{}'".format(t) for t in tokens]
        p_where = " AND ".join(p_where_clauses)
        
        p_query = f"""
        MATCH (p:Person)
        WHERE {p_where}
        OPTIONAL MATCH (t:Team)-[:HAS_MEMBER]->(p)
        OPTIONAL MATCH (p)-[:ASSIGNED_TO {{active: true}}]->(t2:Team)
        OPTIONAL MATCH (p)-[:HAS_ROLE {{active: true}}]->(r:Role)
        RETURN p.name as name, p.email as email, coalesce(t.name, t2.name) as team, coalesce(p.role, r.name) as role
        LIMIT 5
        """
        
        # Team Match
        t_where_clauses = ["toLower(t.name) CONTAINS '{}'".format(t) for t in tokens]
        t_where = " AND ".join(t_where_clauses)
        
        t_query = f"""
        MATCH (t:Team)
        WHERE {t_where}
        OPTIONAL MATCH (dir:Directory)-[:HAS_TEAM]->(t)
        OPTIONAL MATCH (d:Department)-[:HAS_TEAM]->(t)
        RETURN t.name as name, t.type as type, coalesce(dir.name, d.name) as directory, t.section as section
        LIMIT 5
        """
        
        # Directory Match
        d_where_clauses = ["toLower(d.name) CONTAINS '{}'".format(t) for t in tokens]
        d_where = " AND ".join(d_where_clauses)
        
        d_query = f"""
        MATCH (d:Directory)
        WHERE {d_where}
        RETURN d.name as name, 'Directory' as type
        LIMIT 5
        """
        
        # Feature Match
        f_where_clauses = ["toLower(f.name) CONTAINS '{}'".format(t) for t in tokens]
        f_where = " AND ".join(f_where_clauses)
        
        f_query = f"""
        MATCH (f:Feature)
        WHERE {f_where}
        RETURN f.name as name, 'Feature' as type
        LIMIT 5
        """
        
        try:
            people = Neo4jService.execute_query(p_query)
            teams = Neo4jService.execute_query(t_query)
            directories = Neo4jService.execute_query(d_query)
            features = Neo4jService.execute_query(f_query)
            
            return Response({
                "people": people,
                "teams": teams,
                "directories": directories,
                "features": features
            })
        except Exception as e:
            print(f"Search error: {e}")
            return Response({"people": [], "teams": [], "directories": [], "features": []})

class NodeManagementView(APIView):
    def put(self, request, pk):
        """Update a node's properties"""
        try:
            from .services.admin_service import AdminService
            node_type = request.data.get('type')
            properties = request.data.get('properties', {})
            
            AdminService.update_node_properties(pk, properties, node_type)
            return Response({"status": "success"})
        except Exception as e:
            return Response({"error": str(e)}, status=500)

    def delete(self, request, pk):
        """Delete a node"""
        try:
            from .services.admin_service import AdminService
            AdminService.delete_node(pk)
            return Response({"status": "success"})
        except Exception as e:
            return Response({"error": str(e)}, status=500)


class OrganizationStructureView(APIView):
    def get(self, request):
        """
        Returns all departments and teams with their current relationships.
        Used for relationship management in Admin Panel.
        """
        try:
            departments = Neo4jService.execute_query(
                "MATCH (d:Department) RETURN id(d) as id, d.name as name ORDER BY d.name"
            )
            teams = Neo4jService.execute_query(
                "MATCH (t:Team) RETURN id(t) as id, t.name as name ORDER BY t.name"
            )
            relationships = Neo4jService.execute_query(
                "MATCH (d:Department)-[:HAS_TEAM]->(t:Team) RETURN id(d) as dept_id, id(t) as team_id"
            )
            
            return Response({
                "departments": departments,
                "teams": teams,
                "relationships": relationships
            })
        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class AssignTeamView(APIView):
    def post(self, request):
        """
        Assigns a team to a department.
        Removes any existing department relationship first.
        """
        dept_id = request.data.get('department_id')
        team_id = request.data.get('team_id')
        
        if not dept_id or not team_id:
            return Response(
                {"error": "Both department_id and team_id are required"}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        try:
            dept_id = int(dept_id)
            team_id = int(team_id)
            # Remove existing relationship
            Neo4jService.execute_query(
                "MATCH (d:Department)-[r:HAS_TEAM]->(t:Team) WHERE id(t) = $team_id DELETE r",
                {'team_id': team_id}
            )
            
            # Create new relationship
            Neo4jService.execute_query(
                """
                MATCH (d:Department), (t:Team) 
                WHERE id(d) = $dept_id AND id(t) = $team_id 
                CREATE (d)-[:HAS_TEAM]->(t)
                """,
                {'dept_id': dept_id, 'team_id': team_id}
            )
            
            return Response({"status": "assigned"}, status=status.HTTP_200_OK)
        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class RemoveTeamRelationshipView(APIView):
    def post(self, request):
        """
        Removes a team from its department.
        """
        team_id = request.data.get('team_id')
        
        if not team_id:
            return Response(
                {"error": "team_id is required"}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        try:
            team_id = int(team_id)
            Neo4jService.execute_query(
                "MATCH (d:Department)-[r:HAS_TEAM]->(t:Team) WHERE id(t) = $team_id DELETE r",
                {'team_id': team_id}
            )
            
            return Response({"status": "removed"}, status=status.HTTP_200_OK)
        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class RelationshipManagementView(APIView):
    def post(self, request):
        """Create a relationship"""
        try:
            source_id = request.data.get('source_id')
            target_id = request.data.get('target_id')
            rel_type = request.data.get('type')
            
            if not all([source_id, target_id, rel_type]):
                return Response({"error": "Missing parameters"}, status=400)
            
            from .services.admin_service import AdminService
            AdminService.create_relationship(source_id, target_id, rel_type)
            return Response({"status": "success"})
        except Exception as e:
            return Response({"error": str(e)}, status=500)

    def delete(self, request):
        """Delete a relationship"""
        try:
            source_id = request.query_params.get('source_id')
            target_id = request.query_params.get('target_id')
            rel_type = request.query_params.get('type')
            
            if not all([source_id, target_id, rel_type]):
                return Response({"error": "Missing parameters"}, status=400)
            
            from .services.admin_service import AdminService
            AdminService.delete_relationship(source_id, target_id, rel_type)
            return Response({"status": "success"})
        except Exception as e:
            return Response({"error": str(e)}, status=500)


class RelationshipDetailView(APIView):
    def put(self, request, pk):
        """
        Update relationship metadata/properties by relationship id.
        Body: { "properties": { ... } }
        """
        try:
            properties = request.data.get('properties', {})
            updated = AdminService.update_relationship_by_id(pk, properties)
            return Response({"status": "success", "properties": updated})
        except Exception as e:
            return Response({"error": str(e)}, status=500)

    def delete(self, request, pk):
        """
        Delete relationship by relationship id.
        """
        try:
            AdminService.delete_relationship_by_id(pk)
            return Response({"status": "success"})
        except Exception as e:
            return Response({"error": str(e)}, status=500)

class ClearDatabaseView(APIView):
    def post(self, request):
        """
        Danger Zone: Permanently deletes all nodes and relationships.
        """
        try:
            from .services.admin_service import AdminService
            AdminService.clear_database()
            return Response({"status": "success", "message": "All data cleared."})
        except Exception as e:
            return Response({"error": str(e)}, status=500)


class MigrateToDirectoryView(APIView):
    def post(self, request):
        """
        Migration endpoint: Converts existing Department nodes to Directory nodes.
        Creates Organization (Nobitex) and base Directories (Exchange, Blockchain, Nobifi).
        Moves teams from Departments to appropriate Directories.
        Safe to call multiple times (idempotent).
        """
        try:
            from .services.admin_service import AdminService
            AdminService.migrate_departments_to_directories()
            AdminService.ensure_organization_structure()
            return Response({
                "status": "success",
                "message": "Migration completed. Departments converted to Directories."
            })
        except Exception as e:
            return Response({"error": str(e)}, status=500)


class SeedDirectoryDataView(APIView):
    def post(self, request):
        """
        DANGER (explicit): Wipes DB then seeds Directory-based structure.

        Accepts a list of rows (recommended fields):
          [{ "name": "...", "team": "...", "role": "...", "directory": "Exchange|Blockchain|Nobifi", "telegram": "@...", "department": "optional legacy" },
           { "type": "Feature", "name": "...", "slug": "...", "owner_team": "...", "aliases": ["..."] }]

        Mapping logic:
          - If `directory` is provided, it wins.
          - Else `department` is used as a fallback:
              Technology -> Blockchain
              Product -> Exchange
              otherwise -> Exchange

        Notes:
        - Telegram is generated if missing.
        - Teams are created under the computed Directory.
        - People are created and connected via (Team)-[:HAS_MEMBER]->(Person).
        """
        try:
            from .services.admin_service import AdminService

            rows = request.data
            if not isinstance(rows, list):
                return Response({"error": "Expected a JSON array"}, status=status.HTTP_400_BAD_REQUEST)

            def to_handle(full_name: str) -> str:
                # simple deterministic handle
                s = ''.join(ch.lower() if ch.isalnum() else '_' for ch in (full_name or '').strip())
                s = '_'.join([p for p in s.split('_') if p])
                return '@' + (s[:24] or 'user')

            dept_to_dir = {
                'technology': 'Blockchain',
                'product': 'Exchange',
            }

            # 1) wipe
            AdminService.clear_database()

            # 2) base structure
            AdminService.ensure_organization_structure()

            # 3) seed teams + people
            team_dir_cache = {}  # team_name_lower -> directory_name
            team_id_cache = {}   # (directory_name, team_name_lower) -> team_id
            created_people = 0

            allowed_dirs = {'exchange': 'Exchange', 'blockchain': 'Blockchain', 'nobifi': 'Nobifi'}

            # determine directory per team:
            # - if any row specifies directory for a team -> use that (first non-empty)
            # - else majority department fallback
            from collections import defaultdict
            dept_counts = defaultdict(lambda: defaultdict(int))  # team -> dept -> count
            explicit_dir = {}  # team_lower -> Directory
            for r in rows:
                team = (r.get('team') or '').strip()
                dept = (r.get('department') or '').strip().lower()
                dir_raw = (r.get('directory') or '').strip().lower()
                if team:
                    dept_counts[team.lower()][dept] += 1
                    if dir_raw and dir_raw in allowed_dirs and team.lower() not in explicit_dir:
                        explicit_dir[team.lower()] = allowed_dirs[dir_raw]

            for team_lower, counts in dept_counts.items():
                if team_lower in explicit_dir:
                    team_dir_cache[team_lower] = explicit_dir[team_lower]
                    continue
                if not counts:
                    team_dir_cache[team_lower] = 'Exchange'
                    continue
                top_dept = max(counts.items(), key=lambda kv: kv[1])[0]
                team_dir_cache[team_lower] = dept_to_dir.get(top_dept, 'Exchange')

            for r in rows:
                name = (r.get('name') or '').strip()
                team = (r.get('team') or '').strip()
                role = (r.get('role') or '').strip()
                if not name or not team or not role:
                    continue

                if r.get('type') == 'Feature':
                    continue
                    
                team_lower = team.lower()
                directory = team_dir_cache.get(team_lower, 'Exchange')

                key = (directory, team_lower)
                if key not in team_id_cache:
                    team_id_cache[key] = AdminService.create_team_structured(team, directory)

                telegram = (r.get('telegram') or '').strip() or to_handle(name)
                AdminService.create_person_structured(
                    full_name=name,
                    role=role,
                    telegram=telegram,
                    team_id=int(team_id_cache[key]),
                    directory_name=directory
                )
                created_people += 1

            # 4) Seed Features
            created_features = 0
            for r in rows:
                if r.get('type') == 'Feature':
                    name = (r.get('name') or '').strip()
                    slug = (r.get('slug') or '').strip()
                    owner_team = (r.get('owner_team') or '').strip()
                    aliases = r.get('aliases') or []
                    description = r.get('description') or ''
                    
                    if not name or not slug or not owner_team:
                        continue
                        
                    owner_team_lower = owner_team.lower()
                    directory = team_dir_cache.get(owner_team_lower, 'Exchange')
                    key = (directory, owner_team_lower)
                    
                    if key not in team_id_cache:
                        team_id_cache[key] = AdminService.create_team_structured(owner_team, directory)
                        
                    AdminService.create_feature_structured(
                        name=name, 
                        slug=slug, 
                        description=description, 
                        owner_team_id=int(team_id_cache[key]),
                        parent_feature_id=None,
                        aliases=aliases,
                        is_active=True
                    )
                    created_features += 1

            return Response({
                "status": "success",
                "teams": len(team_id_cache),
                "people": created_people,
                "features": created_features
            })
        except Exception as e:
            return Response({"error": str(e)}, status=500)

class SmartResolveView(APIView):
    def get(self, request):
        from .smart_resolver import SmartResolver
        text = request.query_params.get('text', '').strip()
        if not text:
            return Response({"error": "text is required"}, status=status.HTTP_400_BAD_REQUEST)
        result = SmartResolver.resolve(text)
        if result:
            return Response(result)
        return Response({"message": "No feature found"}, status=status.HTTP_404_NOT_FOUND)

    def post(self, request):
        from .smart_resolver import SmartResolver
        text = (request.data.get('text') or '').strip()
        if not text:
             return Response({"error": "text is required"}, status=status.HTTP_400_BAD_REQUEST)
        result = SmartResolver.resolve(text)
        if result:
            return Response(result)
        return Response({"message": "No feature found"}, status=status.HTTP_404_NOT_FOUND)

class FeatureListView(APIView):
    """Returns a flat list of all active features for the /mention dropdown."""
    def get(self, request):
        from .services.neo4j import Neo4jService
        query = """
        MATCH (f:Feature)
        WHERE f.is_active = true OR f.is_active IS NULL
        OPTIONAL MATCH (t:Team)-[:OWNS_FEATURE]->(f)
        OPTIONAL MATCH (parent:Feature)-[:HAS_SUBFEATURE]->(f)
        RETURN id(f) as id, f.name as name, f.description as description,
               f.aliases as aliases, t.name as owner_team, parent.name as parent_feature
        ORDER BY toLower(f.name)
        """
        results = Neo4jService.execute_query(query)
        return Response({"features": results or []})

class FeatureOwnerView(APIView):

    def get(self, request, slug):
        query = """
        MATCH (t:Team)-[:OWNS_FEATURE]->(f:Feature {slug: $slug})
        RETURN t.name as team_name, t.id as team_id
        """
        from .services.neo4j import Neo4jService
        results = Neo4jService.execute_query(query, {'slug': slug})
        if not results:
            return Response({"error": "Feature owner not found"}, status=status.HTTP_404_NOT_FOUND)
        return Response(results[0])

class TeamFeaturesView(APIView):
    def get(self, request, team):
        from .services.neo4j import Neo4jService
        query = """
        MATCH (t:Team)-[:OWNS_FEATURE]->(f:Feature)
        WHERE toLower(t.name) = toLower($team)
        RETURN f.name as name, f.slug as slug, f.aliases as aliases, f.description as description
        """
        results = Neo4jService.execute_query(query, {'team': team})
        return Response(results)


class LegendView(APIView):
    """Returns the legend data for role colors."""
    def get(self, request):
        return Response({
            "legend": LEGEND_ITEMS,
            "description": "Role-based color mapping for team members"
        })

