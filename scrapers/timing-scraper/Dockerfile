FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

ENV RACE_API=http://race-backend:5000
ENV LOG_PATH=/app/logs/timing_scraper.log

CMD ["python", "scraper.py"]
