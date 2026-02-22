import os
import sys
import django
from django.conf import settings

# Setup Django environment
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from api.services.neo4j import Neo4jService

def debug_search(query_str, scope='team'):
    print(f"Searching for '{query_str}' with scope '{scope}'...")
    
    if scope == 'team':
        nodes_query = """
        MATCH (t:Team)
        WHERE toLower(t.name) CONTAINS toLower($query)
        WITH t
        MATCH (t)<-[:HAS_TEAM]-(d:Department)
        OPTIONAL MATCH (t)<-[:ASSIGNED_TO {active: true}]-(p:Person)-[:HAS_ROLE {active: true}]->(r:Role)
        RETURN DISTINCT id(t) as id, labels(t)[0] as group, t.name as label, null as email
        UNION
        MATCH (t:Team)
        WHERE toLower(t.name) CONTAINS toLower($query)
        WITH t
        MATCH (t)<-[:HAS_TEAM]-(d:Department)
        RETURN DISTINCT id(d) as id, labels(d)[0] as group, d.name as label, null as email
        UNION
        MATCH (t:Team)
        WHERE toLower(t.name) CONTAINS toLower($query)
        WITH t
        MATCH (t)<-[:ASSIGNED_TO {active: true}]-(p:Person)
        RETURN DISTINCT id(p) as id, labels(p)[0] as group, p.name as label, p.email as email
        UNION
        MATCH (t:Team)
        WHERE toLower(t.name) CONTAINS toLower($query)
        WITH t
        MATCH (t)<-[:ASSIGNED_TO {active: true}]-(p:Person)-[:HAS_ROLE {active: true}]->(r:Role)
        RETURN DISTINCT id(r) as id, labels(r)[0] as group, r.name as label, null as email
        """
        
        rels_query = """
        MATCH (t:Team)
        WHERE toLower(t.name) CONTAINS toLower($query)
        WITH t
        MATCH (t)<-[:HAS_TEAM]-(d:Department)
        RETURN id(d) as source, id(t) as target, 'HAS_TEAM' as type
        UNION
        MATCH (t:Team)
        WHERE toLower(t.name) CONTAINS toLower($query)
        WITH t
        MATCH (t)<-[r:ASSIGNED_TO {active: true}]-(p:Person)
        RETURN id(p) as source, id(t) as target, type(r) as type
        UNION
        MATCH (t:Team)
        WHERE toLower(t.name) CONTAINS toLower($query)
        WITH t
        MATCH (t)<-[:ASSIGNED_TO {active: true}]-(p:Person)-[r:HAS_ROLE {active: true}]->(role:Role)
        RETURN id(p) as source, id(role) as target, type(r) as type
        """

    try:
        print("Executing Nodes Query...")
        nodes = Neo4jService.execute_query(nodes_query, {'query': query_str})
        print(f"Nodes found: {len(nodes)}")
        for n in nodes:
            print(f" - {n}")

        print("\nExecuting Rels Query...")
        rels = Neo4jService.execute_query(rels_query, {'query': query_str})
        print(f"Relationships found: {len(rels)}")
        for r in rels:
            print(f" - {r}")

    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    debug_search("Batman")
