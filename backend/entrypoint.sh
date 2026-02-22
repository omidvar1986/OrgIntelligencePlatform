#!/bin/sh

# Check if manage.py exists, if not, wait or just run the command
if [ ! -f "manage.py" ]; then
    echo "manage.py not found. Initializing Django project..."
    django-admin startproject core .
    
    # Check if api directory exists before starting app
    if [ ! -d "api" ]; then
        python manage.py startapp api
    else
        echo "api app directory already exists. Skipping startapp."
    fi
fi

# Run migrations (if we were using SQL, but for Neo4j we might valid connections here)
# python manage.py migrate

exec "$@"
