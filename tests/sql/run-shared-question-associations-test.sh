#!/usr/bin/env bash
# Applies the additive migration twice to a unique synthetic database, then
# exercises the practice and mock selectors. Requires psql and a local Postgres.
set -euo pipefail
cd "$(dirname "$0")"
DB="mdcat_shared_questions_$$"
ADMIN_DB="${PGADMINDB:-postgres}"
psql -X -q -v ON_ERROR_STOP=1 -d "$ADMIN_DB" -c "create database $DB"
trap 'psql -X -q -d "$ADMIN_DB" -c "drop database if exists '"$DB"'" >/dev/null' EXIT
psql -X -q -v ON_ERROR_STOP=1 -d "$DB" -f shared-question-associations-fixtures.sql
psql -X -q -v ON_ERROR_STOP=1 -d "$DB" -f ../../supabase/migrations/20261128000200_shared_exam_subject_questions.sql
psql -X -q -v ON_ERROR_STOP=1 -d "$DB" -f ../../supabase/migrations/20261128000200_shared_exam_subject_questions.sql
psql -X -v ON_ERROR_STOP=1 -d "$DB" -f shared-question-associations.test.sql
