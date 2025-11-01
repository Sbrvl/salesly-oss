# Salesly developer commands. Run `make` for the list.
.DEFAULT_GOAL := help
SHELL := /bin/bash
COACH := services/coach

.PHONY: help setup dev test test-web test-coach test-db e2e evals docker stop

help: ## List the commands
	@awk 'BEGIN {FS = ":.*## "} /^[a-z0-9-]+:.*## / {printf "  make %-11s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

setup: ## Check prerequisites, create .env, install dependencies
	@bash scripts/setup.sh

dev: ## Start Supabase, the coach (:8000) and the web app (:3000)
	@bash scripts/dev.sh

test: test-web test-coach test-db ## Run every unit, database and policy test, as CI does

test-web: ## Web unit tests (Vitest)
	pnpm --filter @salesly/web test

test-coach: ## Coach tests (pytest, database tests included), lint, format and types, as in CI
	@bash scripts/supabase-start.sh >/dev/null
	@# Only the local stack's database, never .env: unit tests must not see your models or keys.
	@admin_url=$$(supabase status -o env | sed -n 's/^DB_URL="\(.*\)"$$/\1/p') && \
		coach_url=$$(printf '%s' "$$admin_url" | sed 's#//postgres:postgres@#//salesly_coach:salesly-coach-local-dev@#') && \
		cd $(COACH) && uv run ruff check && uv run ruff format --check && uv run mypy --strict && \
		ADMIN_DATABASE_URL="$$admin_url" DATABASE_URL="$$coach_url" uv run pytest

test-db: ## Row level security tests (pgTAP) and the round-picker parity test against the local stack
	@bash scripts/supabase-start.sh >/dev/null
	supabase test db
	PARITY_DATABASE_URL=$$(supabase status -o env | sed -n 's/^DB_URL="\(.*\)"$$/\1/p') \
		pnpm --filter @salesly/web exec vitest run lib/recommend.parity.test.ts

e2e: ## Browser tests (Playwright) against the local stack and a mock LLM
	@bash scripts/e2e.sh

evals: ## Calibration evals against the real model in .env (costs a few cents)
	@source scripts/local-env.sh && cd $(COACH) && uv run python -m coach.evals

docker: ## Run the coach and the web app as production containers
	@bash scripts/supabase-start.sh >/dev/null
	@source scripts/local-env.sh && docker compose up --build

stop: ## Stop the containers and the local Supabase stack
	-docker compose down
	supabase stop
