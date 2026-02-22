# Org Intelligence Platform

A full-stack platform for visualizing and managing organizational structure as an interactive graph. Built with Django REST Framework, React, and Neo4j.

---

## Overview

Org Intelligence Platform maps your organization's hierarchy as a graph: **Organization → Directory → Team → Person**. Users can explore relationships, search by name or team, and manage nodes through an admin panel. An optional Smart Mention engine suggests who to @mention based on domain and issue type.

---

## Tech Stack

| Layer     | Technology                              |
|-----------|-----------------------------------------|
| Backend   | Django 5.x, Django REST Framework       |
| Database  | Neo4j 5 (graph database)                |
| Frontend  | React 18, Vite, Tailwind CSS            |
| Graph Viz | react-force-graph-2d                    |
| API       | REST                                    |

---

## Graph Model

The Neo4j graph uses the following structure:

```
Organization (e.g. Nobitex)
    └── HAS_DIRECTORY
        └── Directory (e.g. Exchange, Blockchain, Nobifi)
            └── HAS_TEAM
                └── Team
                    └── HAS_MEMBER / ASSIGNED_TO
                        └── Person (with Role, optional tag)
```

**Key relationships:**
- `HAS_DIRECTORY` — Organization → Directory
- `HAS_TEAM` — Directory → Team
- `HAS_MEMBER` / `ASSIGNED_TO` — Team ↔ Person
- `REPORTS_TO` — Person → Person (manager)
- `HAS_ROLE` — Person → Role
- `COLLABORATES_WITH` — Team → Team
- `OWNS_DOMAIN` — Team → Domain (for Smart Mention)

---

## Features

- **Interactive graph visualization** — Zoom, pan, click to inspect nodes
- **Search** — Find people, teams, or directories by name
- **Focused view** — Scope graph by team, directory, or person
- **Admin panel** — Create, edit, delete Directory, Team, Person; manage relationships
- **Node details** — View properties and connections per node
- **Smart Mention (optional)** — Suggest people to mention by domain and issue type
- **Role-based styling** — Nodes colored by type and role

---

## Installation

### Prerequisites

- Docker & Docker Compose (recommended)
- **OR** Python 3.11+, Node 20+, Neo4j 5 (for local dev)

### 1. Clone the repository

```bash
git clone <repository-url>
cd OrgIntelligencePlatform
```

### 2. Environment setup

```bash
cp .env.example .env
```

Edit `.env` and set:

- `NEO4J_URI` — e.g. `bolt://localhost:7687` (local) or `bolt://neo4j:7687` (Docker)
- `NEO4J_USER` — default `neo4j`
- `NEO4J_PASSWORD` — your Neo4j password
- `SECRET_KEY` — a secure random string for Django
- `DEBUG` — `True` for dev, `False` for production

---

## Docker Instructions

Using Docker Compose runs Neo4j, backend, and frontend together:

```bash
docker-compose up -d --build
```

Or use the startup script:

```bash
./start_app.sh
```

**Access URLs (default):**

| Service         | URL                         |
|-----------------|-----------------------------|
| Frontend        | http://localhost:3000       |
| Backend API     | http://localhost:8001/api/  |
| Neo4j Browser   | http://localhost:7475       |

Default Neo4j credentials: `neo4j` / `password` (change in production).

---

## Local Development

### Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate  # or `venv\Scripts\activate` on Windows
pip install -r requirements.txt
```

Load env and run:

```bash
export $(cat ../.env | xargs)  # or use python-dotenv
python manage.py runserver 8001
```

### Frontend

```bash
cd frontend
npm install
```

Set `VITE_API_URL` if the API is not at `http://localhost:8001/api`:

```bash
VITE_API_URL=http://localhost:8001/api npm run dev
```

### Neo4j

Run Neo4j locally (e.g. via Docker) and ensure `NEO4J_URI`, `NEO4J_USER`, and `NEO4J_PASSWORD` in `.env` match.

Optional: apply `schema.cypher` for constraints and seed data.

---

## Project Structure

```
OrgIntelligencePlatform/
├── backend/           # Django API
│   ├── api/           # REST endpoints, services
│   └── core/          # Django settings
├── frontend/          # React + Vite
│   └── src/           # Components, pages, services
├── neo4j/             # Local Neo4j data (gitignored)
├── schema.cypher      # Neo4j schema & seed data
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## Future Roadmap

- [ ] Authentication and role-based access
- [ ] Bulk import from CSV / HR systems
- [ ] Advanced analytics and reporting
- [ ] Export graph as image or PDF
- [ ] Real-time collaboration support

---

## License

See [LICENSE](LICENSE) for details.
