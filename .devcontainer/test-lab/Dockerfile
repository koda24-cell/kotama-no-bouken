# Optional offline Python QA lab. Build only from an approved image in a trusted environment.
FROM python:3.12-bookworm
RUN groupadd --gid 10001 lab && useradd --uid 10001 --gid 10001 --create-home lab
USER lab
WORKDIR /workspace
ENV PYTHONDONTWRITEBYTECODE=1
