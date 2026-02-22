from .neo4j import Neo4jService
from datetime import date

class AdminService:
    # ============================================
    # MIGRATION & INITIALIZATION
    # ============================================
    @staticmethod
    def migrate_departments_to_directories():
        """
        Migrates existing Department nodes to Directory nodes.
        Maps old department names to new directory structure:
        - Product/Technical -> Exchange (default)
        - Creates Organization node (Nobitex) if missing
        - Creates Directories: Exchange, Blockchain, Nobifi
        - Moves teams under appropriate directories
        """
        # 1. Ensure Organization exists
        org_query = """
        MERGE (org:Organization {name: 'Nobitex'})
        RETURN id(org) as id
        """
        Neo4jService.execute_query(org_query)

        # 2. Create base Directories
        dirs_query = """
        MERGE (org:Organization {name: 'Nobitex'})
        MERGE (dir1:Directory {name: 'Exchange'})
        MERGE (dir2:Directory {name: 'Blockchain'})
        MERGE (dir3:Directory {name: 'Nobifi'})
        MERGE (org)-[:HAS_DIRECTORY]->(dir1)
        MERGE (org)-[:HAS_DIRECTORY]->(dir2)
        MERGE (org)-[:HAS_DIRECTORY]->(dir3)
        RETURN count(*) as count
        """
        Neo4jService.execute_query(dirs_query)

        # 3. Migrate existing Departments to Directories
        # Default mapping: all existing departments -> Exchange
        migrate_query = """
        MATCH (dept:Department)
        MERGE (dir:Directory {name: dept.name})
        WITH dept, dir, CASE 
            WHEN dept.name IN ['Product', 'Technical', 'Engineering'] THEN 'Exchange'
            ELSE 'Exchange'
        END AS target_dir_name
        MERGE (target_dir:Directory {name: target_dir_name})
        MERGE (org:Organization {name: 'Nobitex'})
        MERGE (org)-[:HAS_DIRECTORY]->(target_dir)
        
        // Move teams from old Department to new Directory
        OPTIONAL MATCH (dept)-[r:HAS_TEAM]->(t:Team)
        WITH dir, target_dir, t, r
        WHERE t IS NOT NULL
        MERGE (target_dir)-[:HAS_TEAM]->(t)
        DELETE r
        
        // Clean up old Department nodes
        WITH DISTINCT dept
        DETACH DELETE dept
        
        RETURN count(*) as migrated
        """
        Neo4jService.execute_query(migrate_query)

    @staticmethod
    def ensure_organization_structure():
        """
        Ensures Organization and base Directories exist.
        Safe to call multiple times (idempotent).
        """
        query = """
        MERGE (org:Organization {name: 'Nobitex'})
        MERGE (dir1:Directory {name: 'Exchange'})
        MERGE (dir2:Directory {name: 'Blockchain'})
        MERGE (dir3:Directory {name: 'Nobifi'})
        MERGE (org)-[:HAS_DIRECTORY]->(dir1)
        MERGE (org)-[:HAS_DIRECTORY]->(dir2)
        MERGE (org)-[:HAS_DIRECTORY]->(dir3)
        RETURN id(org) as org_id
        """
        result = Neo4jService.execute_query(query)
        return result[0]['org_id'] if result else None

    # ============================================
    # LEGACY METHODS (kept for Bulk Import compatibility)
    # ============================================
    @staticmethod
    def create_person(name, email, role_name, team_name):
        query = """
        MERGE (p:Person {email: $email})
        SET p.name = $name
        WITH p
        MATCH (r:Role {name: $role_name})
        MATCH (t:Team {name: $team_name})
        MERGE (p)-[:ASSIGNED_TO {active: true, start_date: date($today)}]->(t)
        MERGE (p)-[:HAS_ROLE {active: true, start_date: date($today)}]->(r)
        RETURN p.name
        """
        Neo4jService.execute_query(query, {
            'name': name, 'email': email, 
            'role_name': role_name, 'team_name': team_name,
            'today': str(date.today())
        })

    @staticmethod
    def create_team(name, team_type, department_name):
        # Legacy: maps department_name to directory
        AdminService.ensure_organization_structure()
        query = """
        MERGE (t:Team {name: $name})
        SET t.type = $type, t.id = 'team_' + toLower(replace($name, ' ', '_'))
        WITH t
        MERGE (dir:Directory {name: $dept_name})
        MERGE (org:Organization {name: 'Nobitex'})
        MERGE (org)-[:HAS_DIRECTORY]->(dir)
        MERGE (dir)-[:HAS_TEAM]->(t)
        RETURN t.name
        """
        Neo4jService.execute_query(query, {'name': name, 'type': team_type, 'dept_name': department_name})

    @staticmethod
    def bulk_import_people(people_list):
        """
        Bulk import: ensures Directory (from department/directory field), Team, Role, Person,
        and connects Team to Directory so the graph shows correct structure.
        """
        AdminService.ensure_organization_structure()
        query = """
        UNWIND $people AS person
        
        // 1. Ensure Organization and Directory (use department/directory from JSON)
        WITH person,
             CASE WHEN person.department IS NOT NULL AND trim(person.department) <> '' 
                  THEN trim(person.department) ELSE 'Exchange' END AS dir_name
        MERGE (org:Organization {name: 'Nobitex'})
        MERGE (dir:Directory {name: dir_name})
        MERGE (org)-[:HAS_DIRECTORY]->(dir)
        
        // 2. Ensure Team and link to Directory
        WITH person, dir, dir_name
        MERGE (team:Team {name: person.team})
        ON CREATE SET team.id = 'team_' + toLower(replace(person.team, ' ', '_')), team.type = 'Product'
        MERGE (dir)-[:HAS_TEAM]->(team)
        
        // 3. Ensure Role
        MERGE (role:Role {name: person.role})
        ON CREATE SET role.level = 'IC'
        
        // 4. Ensure Person (update if exists)
        MERGE (p:Person {name: person.name})
        ON CREATE SET p.email = toLower(replace(person.name, ' ', '.')) + '@org.com', p.role = person.role
        ON MATCH SET p.role = person.role
        
        // 5. Link Person to Team (ASSIGNED_TO for legacy compatibility) and Team to Person (HAS_MEMBER for graph)
        MERGE (p)-[r_team:ASSIGNED_TO {active: true}]->(team)
        ON CREATE SET r_team.start_date = date($today)
        WITH person, team, role, p
        MERGE (team)-[:HAS_MEMBER]->(p)
        
        MERGE (p)-[r_role:HAS_ROLE {active: true}]->(role)
        ON CREATE SET r_role.start_date = date($today)
        
        RETURN count(p) as imported_count
        """
        Neo4jService.execute_query(query, {'people': people_list, 'today': str(date.today())})

    # ============================================
    # NEW STRUCTURED ADMIN METHODS (Directory-based)
    # ============================================
    @staticmethod
    def create_directory(directory_name: str):
        """
        Creates a Directory node and links it to Organization.
        """
        AdminService.ensure_organization_structure()
        query = """
        MATCH (org:Organization {name: 'Nobitex'})
        MERGE (dir:Directory {name: $name})
        MERGE (org)-[:HAS_DIRECTORY]->(dir)
        RETURN id(dir) as id
        """
        result = Neo4jService.execute_query(query, {'name': directory_name})
        return result[0]['id'] if result else None

    @staticmethod
    def create_team_structured(team_name: str, directory_name: str):
        """
        Creates a Team under a Directory. Ensures Organization and Directory exist
        (MERGE) so the team is always connected to the correct directory per JSON.
        """
        AdminService.ensure_organization_structure()
        query = """
        MERGE (org:Organization {name: 'Nobitex'})
        MERGE (dir:Directory {name: $dir_name})
        MERGE (org)-[:HAS_DIRECTORY]->(dir)
        WITH dir
        MERGE (t:Team {name: $name})
        MERGE (dir)-[:HAS_TEAM]->(t)
        RETURN id(t) as id
        """
        result = Neo4jService.execute_query(query, {'name': team_name, 'dir_name': directory_name})
        return result[0]['id'] if result else None

    @staticmethod
    def create_person_structured(full_name: str, role: str, telegram: str, team_ids, directory_name: str = None, tag: str = None):
        """
        Creates a Person and links to each Team in team_ids via HAS_MEMBER.
        team_ids: int or list of int (at least one required).
        tag: optional (e.g. App, Frontend, Backend) to distinguish engineers/QAs by area.
        """
        if not team_ids:
            raise ValueError("At least one team_id is required")
        ids = [int(team_ids)] if isinstance(team_ids, (int, float)) else [int(t) for t in team_ids]
        if directory_name and ids:
            AdminService.reassign_team_directory(ids[0], directory_name)

        tag_val = (tag or '').strip() or None
        create_query = """
        CREATE (p:Person {name: $name, role: $role, telegram: $telegram})
        RETURN id(p) as id
        """
        result = Neo4jService.execute_query(create_query, {
            'name': full_name,
            'role': role,
            'telegram': telegram
        })
        if not result:
            return None
        person_id = result[0]['id']
        if tag_val:
            Neo4jService.execute_query(
                "MATCH (p:Person) WHERE id(p) = $id SET p.tag = $tag RETURN p.tag",
                {'id': person_id, 'tag': tag_val}
            )

        for team_id in ids:
            link_query = """
            MATCH (p:Person) WHERE id(p) = $person_id
            MATCH (t:Team) WHERE id(t) = $team_id
            MERGE (t)-[:HAS_MEMBER]->(p)
            RETURN id(t) as team_id
            """
            Neo4jService.execute_query(link_query, {'person_id': person_id, 'team_id': team_id})

        return person_id

    @staticmethod
    def list_directories():
        """
        Lists all Directory nodes.
        """
        query = """
        MATCH (dir:Directory)
        OPTIONAL MATCH (org:Organization)-[:HAS_DIRECTORY]->(dir)
        RETURN id(dir) as id, dir.name as name
        ORDER BY toLower(dir.name)
        """
        return Neo4jService.execute_query(query)

    @staticmethod
    def list_teams_with_directory():
        """
        Lists teams with their parent Directory.
        """
        query = """
        MATCH (t:Team)
        OPTIONAL MATCH (dir:Directory)-[:HAS_TEAM]->(t)
        RETURN id(t) as id, t.name as name, dir.name as directory
        ORDER BY toLower(t.name)
        """
        return Neo4jService.execute_query(query)

    @staticmethod
    def list_people_with_team():
        """
        Lists people with their teams (one row per person). Each person has team_ids and team_names (lists).
        """
        query = """
        MATCH (p:Person)
        OPTIONAL MATCH (t:Team)-[:HAS_MEMBER]->(p)
        WITH p, collect(DISTINCT t) as teamList
        WITH p, [t IN teamList WHERE t IS NOT NULL] as teams
        WITH p, teams,
               [t IN teams | id(t)] as team_ids,
               [t IN teams | t.name] as team_names
        OPTIONAL MATCH (t0:Team)-[:HAS_MEMBER]->(p)
        OPTIONAL MATCH (dir:Directory)-[:HAS_TEAM]->(t0)
        WITH p, team_ids, team_names, collect(DISTINCT dir.name)[0] as directory
        RETURN id(p) as id,
               p.name as name,
               p.role as role,
               p.telegram as telegram,
               p.tag as tag,
               team_ids,
               team_names,
               directory
        ORDER BY toLower(p.name)
        """
        return Neo4jService.execute_query(query)

    @staticmethod
    def reassign_team_directory(team_id: int, directory_name: str):
        """
        Moves a team under a different Directory.
        """
        AdminService.ensure_organization_structure()
        query = """
        MATCH (t:Team) WHERE id(t) = $team_id
        OPTIONAL MATCH (old:Directory)-[r:HAS_TEAM]->(t)
        DELETE r
        WITH t
        MATCH (dir:Directory {name: $dir_name})
        MERGE (dir)-[:HAS_TEAM]->(t)
        RETURN id(dir) as dir_id
        """
        Neo4jService.execute_query(query, {'team_id': int(team_id), 'dir_name': directory_name})

    @staticmethod
    def update_node_properties(node_id, properties, node_type):
        """
        Updates node properties and relationships.
        """
        if node_type == 'Person':
            if 'name' in properties:
                query = "MATCH (p:Person) WHERE id(p) = $id SET p.name = $name RETURN p.name"
                Neo4jService.execute_query(query, {'id': int(node_id), 'name': properties['name']})

            if 'telegram' in properties:
                query = "MATCH (p:Person) WHERE id(p) = $id SET p.telegram = $telegram RETURN p.telegram"
                Neo4jService.execute_query(query, {'id': int(node_id), 'telegram': properties.get('telegram', '')})

            if 'role' in properties:
                query = "MATCH (p:Person) WHERE id(p) = $id SET p.role = $role RETURN p.role"
                Neo4jService.execute_query(query, {'id': int(node_id), 'role': properties.get('role', '')})

            if 'tag' in properties:
                tag_val = (properties.get('tag') or '').strip() or None
                if tag_val is None:
                    Neo4jService.execute_query("MATCH (p:Person) WHERE id(p) = $id REMOVE p.tag RETURN id(p)", {'id': int(node_id)})
                else:
                    Neo4jService.execute_query("MATCH (p:Person) WHERE id(p) = $id SET p.tag = $tag RETURN p.tag", {'id': int(node_id), 'tag': tag_val})
            
            team_ids = properties.get('team_ids')
            if team_ids is None and properties.get('team_id') is not None:
                team_ids = [properties['team_id']]
            if team_ids is not None:
                if not isinstance(team_ids, list):
                    team_ids = [team_ids] if team_ids else []
                team_ids = [int(t) for t in team_ids if t is not None and str(t).strip() != '']

                # Remove all existing HAS_MEMBER links to this person, then add new ones
                query = """
                MATCH (p:Person) WHERE id(p) = $person_id
                OPTIONAL MATCH (old_t:Team)-[old_r:HAS_MEMBER]->(p)
                DELETE old_r
                WITH p
                RETURN id(p) as id
                """
                Neo4jService.execute_query(query, {'person_id': int(node_id)})

                for team_id in team_ids:
                    link_query = """
                    MATCH (p:Person) WHERE id(p) = $person_id
                    MATCH (t:Team) WHERE id(t) = $team_id
                    MERGE (t)-[:HAS_MEMBER]->(p)
                    RETURN id(t) as team_id
                    """
                    Neo4jService.execute_query(link_query, {'person_id': int(node_id), 'team_id': team_id})
                
        elif node_type == 'Team':
            if 'name' in properties:
                query = "MATCH (t:Team) WHERE id(t) = $id SET t.name = $name RETURN t.name"
                Neo4jService.execute_query(query, {'id': int(node_id), 'name': properties.get('name', '')})

            if properties.get('directory'):
                AdminService.reassign_team_directory(int(node_id), properties['directory'])

        elif node_type == 'Directory':
            if 'name' in properties:
                query = "MATCH (dir:Directory) WHERE id(dir) = $id SET dir.name = $name RETURN dir.name"
                Neo4jService.execute_query(query, {'id': int(node_id), 'name': properties.get('name', '')})

    @staticmethod
    def delete_node(node_id):
        """
        Hard deletes a node and its relationships using DETACH DELETE.
        """
        query = "MATCH (n) WHERE id(n) = $id DETACH DELETE n"
        Neo4jService.execute_query(query, {'id': int(node_id)})

    @staticmethod
    def delete_relationship_by_id(rel_id: int):
        """
        Deletes a relationship by Neo4j internal relationship id.
        """
        query = """
        MATCH ()-[r]->()
        WHERE id(r) = $id
        DELETE r
        """
        Neo4jService.execute_query(query, {'id': int(rel_id)})

    @staticmethod
    def update_relationship_by_id(rel_id: int, properties: dict):
        """
        Updates relationship properties by Neo4j internal relationship id.
        """
        if properties is None:
            properties = {}
        query = """
        MATCH ()-[r]->()
        WHERE id(r) = $id
        SET r += $props
        RETURN properties(r) as properties
        """
        result = Neo4jService.execute_query(query, {'id': int(rel_id), 'props': properties})
        return result[0]['properties'] if result else {}

    @staticmethod
    def delete_relationship(source_id, target_id, rel_type):
        """
        Deletes a specific relationship between two nodes.
        """
        query = """
        MATCH (a)-[r]->(b)
        WHERE id(a) = $source_id AND id(b) = $target_id AND type(r) = $rel_type
        DELETE r
        """
        Neo4jService.execute_query(query, {
            'source_id': int(source_id),
            'target_id': int(target_id),
            'rel_type': rel_type
        })

    @staticmethod
    def create_relationship(source_id, target_id, rel_type):
        """
        Creates a relationship between two nodes.
        """
        query = """
        MATCH (a), (b)
        WHERE id(a) = $source_id AND id(b) = $target_id
        MERGE (a)-[r:%s]->(b)
        SET r.active = true, r.start_date = date($today)
        RETURN type(r)
        """ % rel_type
        
        Neo4jService.execute_query(query, {
            'source_id': int(source_id),
            'target_id': int(target_id),
            'today': str(date.today())
        })

    @staticmethod
    def clear_database():
        """
        Permanently deletes ALL nodes and relationships from the database.
        """
        query = "MATCH (n) DETACH DELETE n"
        Neo4jService.execute_query(query)
