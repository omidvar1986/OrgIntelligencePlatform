FROM node:20-alpine

WORKDIR /app

COPY package.json package-lock.json* ./

# Install dependencies if package.json exists, otherwise wait for volume mount
RUN if [ -f package.json ]; then npm install; fi

COPY . .

# Expose port 5173 for Vite
EXPOSE 5173

CMD ["npm", "run", "dev", "--", "--host"]
