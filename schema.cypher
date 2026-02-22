// 1. Clean up (Reset DB for Phase 2)
MATCH (n) DETACH DELETE n;

// 2. Constraints & Indexes
// Ensure email is unique for Persons
CREATE CONSTRAINT person_email_unique IF NOT EXISTS FOR (p:Person) REQUIRE p.email IS UNIQUE;
CREATE CONSTRAINT team_name_unique IF NOT EXISTS FOR (t:Team) REQUIRE t.name IS UNIQUE;
CREATE CONSTRAINT department_name_unique IF NOT EXISTS FOR (d:Department) REQUIRE d.name IS UNIQUE;
CREATE CONSTRAINT role_name_unique IF NOT EXISTS FOR (r:Role) REQUIRE r.name IS UNIQUE;
CREATE CONSTRAINT domain_name_unique IF NOT EXISTS FOR (dom:Domain) REQUIRE dom.name IS UNIQUE;

// Indexes
CREATE INDEX person_name_index IF NOT EXISTS FOR (p:Person) ON (p.name);
CREATE INDEX team_name_index IF NOT EXISTS FOR (t:Team) ON (t.name);

// 3. Initial Seed Data (Batman Version)

// Departments
MERGE (dept_mgmt:Department {name: 'Management', id: 'dept_mgmt'})
MERGE (dept_eng:Department {name: 'Engineering', id: 'dept_eng'})
MERGE (dept_ops:Department {name: 'Operations', id: 'dept_ops'})
MERGE (dept_intel:Department {name: 'Intelligence', id: 'dept_intel'});

// Teams
MERGE (team_exec:Team {name: 'Executive Board', id: 'team_exec', type: 'Management'})
MERGE (team_rd:Team {name: 'R&D', id: 'team_rd', type: 'Product'})
MERGE (team_gotham:Team {name: 'Gotham Project', id: 'team_gotham', type: 'Product'})
MERGE (team_oracle:Team {name: 'Oracle/Intel', id: 'team_oracle', type: 'Platform'})
MERGE (team_cave:Team {name: 'Cave Ops', id: 'team_cave', type: 'Operations'});

// Roles
MERGE (r_ceo:Role {name: 'CEO', level: 'Exec'})
MERGE (r_cto:Role {name: 'CTO', level: 'Exec'})
MERGE (r_ops_mgr:Role {name: 'Operations Manager', level: 'Lead'})
MERGE (r_sr_eng:Role {name: 'Senior Engineer', level: 'IC'})
MERGE (r_jr_eng:Role {name: 'Junior Engineer', level: 'IC'})
MERGE (r_data_lead:Role {name: 'Data Lead', level: 'Lead'});

// Domains
MERGE (d_wayne_ent:Domain {name: 'Wayne Enterprises', critical_level: 'Critical'})
MERGE (d_tech:Domain {name: 'Bat-Tech', critical_level: 'High'})
MERGE (d_surveil:Domain {name: 'Surveillance', critical_level: 'High'})
MERGE (d_logistics:Domain {name: 'Logistics', critical_level: 'Medium'});

// People
MERGE (bruce:Person {name: 'Bruce Wayne', email: 'bruce@wayne.com'})
MERGE (lucius:Person {name: 'Lucius Fox', email: 'lucius@wayne.com'})
MERGE (alfred:Person {name: 'Alfred Pennyworth', email: 'alfred@wayne.com'})
MERGE (dick:Person {name: 'Dick Grayson', email: 'dick@wayne.com'})
MERGE (barbara:Person {name: 'Barbara Gordon', email: 'barbara@wayne.com'})
MERGE (tim:Person {name: 'Tim Drake', email: 'tim@wayne.com'});

// Structure Relationships (Departments -> Teams)
MERGE (dept_mgmt)-[:HAS_TEAM]->(team_exec)
MERGE (dept_eng)-[:HAS_TEAM]->(team_rd)
MERGE (dept_eng)-[:HAS_TEAM]->(team_gotham)
MERGE (dept_intel)-[:HAS_TEAM]->(team_oracle)
MERGE (dept_ops)-[:HAS_TEAM]->(team_cave);

// --- Versioned Relationships (ASSIGNED_TO, HAS_ROLE) ---
// Note: We use `active: true` and `start_date` for current version.

// Bruce Wayne: CEO, Executive Team
MERGE (bruce)-[:ASSIGNED_TO {active: true, start_date: date('2020-01-01')}]->(team_exec)
MERGE (bruce)-[:HAS_ROLE {active: true, start_date: date('2020-01-01')}]->(r_ceo)
MERGE (bruce)-[:REPORTS_TO]->(bruce) // Reports to self? Or Board? Leaving as self for top node

// Lucius Fox: CTO, R&D
MERGE (lucius)-[:ASSIGNED_TO {active: true, start_date: date('2020-01-01')}]->(team_rd)
MERGE (lucius)-[:HAS_ROLE {active: true, start_date: date('2020-01-01')}]->(r_cto)
MERGE (lucius)-[:REPORTS_TO]->(bruce)

// Alfred Pennyworth: Ops Manager, Cave Ops
MERGE (alfred)-[:ASSIGNED_TO {active: true, start_date: date('2020-01-01')}]->(team_cave)
MERGE (alfred)-[:HAS_ROLE {active: true, start_date: date('2020-01-01')}]->(r_ops_mgr)
MERGE (alfred)-[:REPORTS_TO]->(bruce)

// Dick Grayson: Sr Engineer, Gotham Project
MERGE (dick)-[:ASSIGNED_TO {active: true, start_date: date('2023-01-01')}]->(team_gotham)
MERGE (dick)-[:HAS_ROLE {active: true, start_date: date('2023-01-01')}]->(r_sr_eng)
MERGE (dick)-[:REPORTS_TO]->(bruce) // Direct report to Bruce in this org

// Barbara Gordon: Data Lead, Oracle
MERGE (barbara)-[:ASSIGNED_TO {active: true, start_date: date('2022-01-01')}]->(team_oracle)
MERGE (barbara)-[:HAS_ROLE {active: true, start_date: date('2022-01-01')}]->(r_data_lead)
MERGE (barbara)-[:REPORTS_TO]->(bruce)

// Tim Drake: Jr Engineer, Gotham Project
MERGE (tim)-[:ASSIGNED_TO {active: true, start_date: date('2024-01-01')}]->(team_gotham)
MERGE (tim)-[:HAS_ROLE {active: true, start_date: date('2024-01-01')}]->(r_jr_eng)
MERGE (tim)-[:REPORTS_TO]->(dick)

// --- Team Dependencies & Domain Ownership ---
MERGE (team_rd)-[:COLLABORATES_WITH]->(team_gotham)
MERGE (team_oracle)-[:COLLABORATES_WITH]->(team_gotham)
MERGE (team_cave)-[:COLLABORATES_WITH]->(team_exec)

MERGE (team_exec)-[:OWNS_DOMAIN]->(d_wayne_ent)
MERGE (team_rd)-[:OWNS_DOMAIN]->(d_tech)
MERGE (team_oracle)-[:OWNS_DOMAIN]->(d_surveil)
MERGE (team_cave)-[:OWNS_DOMAIN]->(d_logistics);

