FROM node:24-slim AS web
WORKDIR /src
COPY package*.json ./
RUN npm ci
COPY index.html main.jsx style.css vite.config.js ./
RUN npm run build

FROM python:3.12-slim
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd -m tracker && chown tracker /srv
COPY --from=web /src/dist dist
COPY app.py .
USER tracker
EXPOSE 8000
CMD ["python","-m","uvicorn","app:app","--host","0.0.0.0","--port","8000"]
