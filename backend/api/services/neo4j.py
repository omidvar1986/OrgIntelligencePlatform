import os
from neo4j import GraphDatabase

class Neo4jService:
    _driver = None

    @classmethod
    def get_driver(cls):
        if cls._driver is None:
            uri = os.getenv("NEO4J_URI", "bolt://localhost:7687")
            user = os.getenv("NEO4J_USER", "neo4j")
            password = os.getenv("NEO4J_PASSWORD", "password")
            cls._driver = GraphDatabase.driver(uri, auth=(user, password))
        return cls._driver

    @classmethod
    def close_driver(cls):
        if cls._driver:
            cls._driver.close()
            cls._driver = None

    @staticmethod
    def execute_query(query, parameters=None, db=None):
        driver = Neo4jService.get_driver()
        with driver.session(database=db) as session:
            result = session.run(query, parameters or {})
            return [record.data() for record in result]
