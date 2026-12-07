# Image cho Render (Docker) hoặc chạy cục bộ. Render free: 512 MB RAM → 1 worker uvicorn.
FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
WORKDIR /srv/BE
COPY BE/requirements.txt .
RUN pip install -r requirements.txt
COPY BE/ .
# seed của DA cần cho scripts/seed.py và token demo
COPY DA/data/seed /srv/DA/data/seed
EXPOSE 8000
CMD ["sh", "-c", "alembic upgrade head && python -m scripts.bootstrap && uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips='*'"]
