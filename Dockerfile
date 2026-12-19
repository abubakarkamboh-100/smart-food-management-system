FROM node:22-bookworm-slim AS ui
WORKDIR /ui
COPY package*.json ./
RUN --mount=type=secret,id=ca if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; npm ci --no-audit
COPY index.html vite.config.js tailwind.config.js postcss.config.js ./
COPY src src
COPY public public
RUN npm run build
FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/*
WORKDIR /project/backend
COPY backend/requirements.txt .
RUN --mount=type=secret,id=ca if [ -f /run/secrets/ca ]; then export PIP_CERT=/run/secrets/ca; fi; pip install --no-cache-dir -r requirements.txt
COPY --chown=1000:1000 backend .
COPY --chown=1000:1000 --from=ui /ui/dist /project/dist
ENV PYTHONDONTWRITEBYTECODE=1
USER 1000
EXPOSE 8719
CMD ["sh","-c","python -m alembic upgrade head && exec uvicorn serve:app --host 0.0.0.0 --port 8719"]
