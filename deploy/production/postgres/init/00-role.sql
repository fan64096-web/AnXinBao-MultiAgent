\set ON_ERROR_STOP on
\getenv app_password DB_PASSWORD
CREATE ROLE insurance LOGIN PASSWORD :'app_password';
ALTER DATABASE insurance OWNER TO insurance;
