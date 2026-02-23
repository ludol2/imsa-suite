FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

ENV DB_PATH=/app/database/imsa.db
ENV LOG_PATH=/app/logs/race_backend.log

EXPOSE 5000
CMD ["python", "app.py"]
