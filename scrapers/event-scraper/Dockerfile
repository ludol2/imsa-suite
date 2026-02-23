FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

ENV LOG_PATH=/app/logs/event_scraper.log
CMD ["python", "scraper.py"]
