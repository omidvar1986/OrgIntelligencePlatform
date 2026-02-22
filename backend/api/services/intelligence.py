from .neo4j import Neo4jService

class SmartMentionEngine:
    @staticmethod
    def suggest_mentions(domain_name, issue_type):
        """
        Suggests people to mention based on the domain and issue type.
        Logic:
        1. Find the Team that OWNS the Domain.
        2. Based on Issue Type, find the specific Role in that Team.
           - Bug -> QA, Software Engineer
           - Feature -> Product Manager, Team Lead
           - Critical -> Team Lead, Engineering Manager
        """
        
        # Map issue type to target roles
        role_map = {
            'Bug': ['QA', 'Software Engineer'],
            'Feature': ['Product Manager', 'Team Lead'],
            'Incident': ['Team Lead', 'Head of Engineering', 'Director'],
            'Question': ['Product Manager', 'Team Lead']
        }
        
        target_roles = role_map.get(issue_type, ['Team Lead'])
        
        query = """
        MATCH (t:Team)-[:OWNS_DOMAIN]->(d:Domain {name: $domain_name})
        MATCH (t)-[:ASSIGNED_TO {active: true}]->(p:Person)-[:HAS_ROLE {active: true}]->(r:Role)
        WHERE r.name IN $target_roles
        RETURN p.name as name, p.email as email, r.name as role, t.name as team, 'Direct Responsibility' as reason
        UNION
        MATCH (t:Team)-[:OWNS_DOMAIN]->(d:Domain {name: $domain_name})
        MATCH (t)-[:ASSIGNED_TO {active: true}]->(p:Person)-[:HAS_ROLE {active: true}]->(r:Role {name: 'Team Lead'})
        WHERE NOT r.name IN $target_roles
        RETURN p.name as name, p.email as email, r.name as role, t.name as team, 'Team Lead Fallback' as reason
        """
        
        results = Neo4jService.execute_query(query, {'domain_name': domain_name, 'target_roles': target_roles})
        
        # Deduplicate by email
        unique_results = {r['email']: r for r in results}.values()
        return list(unique_results)

    @staticmethod
    def find_shortest_path_to_manager(person_email, manager_level='Exec'):
        query = """
        MATCH (start:Person {email: $email}), (end:Person)-[:HAS_ROLE]->(r:Role)
        WHERE r.level = $level
        MATCH p = shortestPath((start)-[:REPORTS_TO*]->(end))
        RETURN [n in nodes(p) | {name: n.name, email: n.email}] as path, length(p) as distance
        ORDER BY distance ASC
        LIMIT 1
        """
        return Neo4jService.execute_query(query, {'email': person_email, 'level': manager_level})
