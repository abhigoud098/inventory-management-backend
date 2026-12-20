<!-- <p align="center">
  <a href="#" target="_blank"><img src="#" width="200" alt="logo" /></a>
</p> -->

<p align="center">
  <a href="#" target="_blank">NestJS App</a> built using Nest framework with Typescript & Postgres database.
</p>

## Description

To be specified.

## Installation

_Note: Skip this section for docker based production deployment_

```bash
# install dependencies
$ npm install
```

## Setup

Copy the contents of example.env to create .env in the root and update env variables to set server configuration to run.

First you need to run and initialize databases.

> For non docker environment

`DATABASE_URL`, `REDIS_URI` in .env will be use to connect with databases, Please make sure you have correct connection uri here.

```bash
# development
$ npm run db:init

# production
$ npm run db:migrate:deploy
$ npm run db:seed
```

> For docker environment

_Note: If you already have running required database containers then you can follow same setup as mentioned above for non docker environment._

`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_PORT`, `REDIS_PORT`, `REDIS_PASSWORD` will be use to create database containers with authentication credential from .env, So make sure `DATABASE_URL` and `REDIS_URI` have exact same user, password and port for connection.

To run production database containers you need to set `POSTGRES_DATA_VOLUME` and `REDIS_DATA_VOLUME` value to be set in .env file to mount the volume into host machine.

```bash
# development
$ npm run dev:db
$ npm run db:init

# production
$ npm run prod:db
$ npm run db:migrate:deploy
$ npm run db:seed
```

For convenience to switch between docker environment to local environment & testing, Please create host entry in your machine with following:-

```
127.0.0.1 postgres
127.0.0.1 redis
```

## Run the server in docker container

```bash
# development
$ npm run dev
$ npm run dev:stop # To shut down containers

# production
$ npm run prod
$ npm run prod:stop # To shut down containers
```

## Run the server in local machine

```bash
# development
$ npm run start:dev

# production
$ npm run start:prod
```

## Test

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Migrate/Sync Database Schema

```bash
# initialize database - push schema, add constraints & seed database
$ npm run db:init

# preview schema
$ npm run db:studio

# seed database
$ npm run db:seed

# seed specific seed file into the database
$ npm run db:seed:only -- categories

# add constraints in schema (Note: Not required, If not using `db:schema:push` on staging or production env)
$ npm run db:schema:constraints

# add constraints for the specific table
$ npm run db:schema:constraints:only <table name> # i.e. `npm run db:schema:constraints:only user` to add constraints into the user table

# generate client with schema
$ npm run db:client:generate

# push schema changes to the database without migration
$ npm run db:schema:push

# generate migration for new changes
$ npm run db:migration:create

# generate migration for new changes & deploy
$ npm run db:migrate:dev

# reset database
$ npm run db:migrate:reset

# deploy all migrations
$ npm run db:migrate:deploy
```

## API Documentation

```bash
# development
http://localhost:{PORT}/api-spec

# production
{API_URL}/api-spec
```

## Monitoring

To enable metrics server update `.env` file with below variables -

```bash
ENABLE_METRICS=true
METRICS_PORT=8080
METRICS_HOST=0.0.0.0
```

Copy `example.env` file & create `.env` file in `monitoring` directory. Then use below command to start/stop monitoring tools `Prometheus` & `Grafana`

```bash
# start
$ npm run monitoring

# stop
$ npm run monitoring:stop
```

To access `Grafana` & `Prometheus` navigate to below urls -

```bash
# Grafana
http://127.0.0.1:{GFAFANA_PORT}

# Prometheus
http://127.0.0.1:{PROMETHEUS_PORT}

```

## Email verification for template users

Only `NODE_ENV=production` sends email. Development and test use `000000` locally.
For production set `RESEND_API_KEY` in `.env` and use an address on a verified Resend domain for
`RESEND_FROM_EMAIL`. The default sender `onboarding@resend.dev` is for testing
with the email address of the Resend account. Restart Nest after changes.

1. POST `/auth/register` with `firstname`, `lastname`, `country`, `email` and `password`.
   HTTP 202 with `data.verificationRequired` means verification is pending.
2. Repeat the same request with `emailVerificationCode` as a six-digit string.
   HTTP 201 creates the user and sets the login cookie. The code expires after
   two minutes. A wrong, expired or used code returns 422. To resend after expiry, POST `/auth/send-code`
   with `{"email":"user@example.org","type":"register"}`. Early retries return 429.
3. If including `mobile`, also submit `mobileVerificationCode` in step 2.
   Production SMS delivery requires an implementation of `SmsService.send`.

The shop owner route `/shop/auth/register` has a separate registration flow.

## ShopSavy API

The shop runs alongside the template. For local development use
`http://localhost:9001` and send cookies with requests. Set distinct random
values (at least 32 characters each) for `SHOP_JWT_SECRET` and `JWT_REFRESH_SECRET`.
The template uses its own JWT configuration. Keep the initial setup private
until the owner has registered. One database represents one business.

For a fresh local setup run these commands from the project root.

```sh
docker compose up -d --build --renew-anon-volumes
docker compose exec nestjs-app npm run db:schema:push -- --skip-generate
docker compose exec nestjs-app npm run db:seed:only -- categories
```

The generated client is held in an anonymous volume in the development
override. Rebuild and renew that volume after changing the Prisma schema.
PostgreSQL and Redis use named volumes. For production explicitly select
`-f docker-compose.yaml` to exclude the local watch override and review
database migrations separately.

All paths below are relative to that base URL. Sign in again to set cookies for the new paths.

### Authentication

Register once with POST `/shop/auth/register`. Send name, email, phone, pin,
password and shopName as strings. The optional countryCode defaults to +91.
Registration creates the owner, default store, settings and owner staff member
in one transaction. The original Prisma User maps to ShopUser in Nest and
retains the PostgreSQL table "User". The template's lowercase user table is
separate. Before importing legacy records, convert plaintext staff PINs and
passwords to bcrypt hashes. Existing Next.js sessions require a new login.

| Method and path | Request or behavior |
| --- | --- |
| POST /shop/auth/login | identifier (email or phone), password |
| POST /shop/auth/staff-pin | staffId, pin |
| POST /shop/auth/reset-password | identifier, pin, newPassword |
| GET /shop/auth/session | Current account, home and frontend routes |
| POST /shop/auth/refresh | Rotate tokens using cookies only |
| POST /shop/auth/logout | Revoke the session and clear all three cookies |

Registration, login and staff PIN login set three HttpOnly cookies. The
shopsavy_access_token lasts 15 minutes. The shopsavy_refresh_token and
sessionid last seven days. The refresh cookie is scoped to /shop/auth.
Use credentials: 'include' on every browser request, including login.
Keep frontend and backend on the same site and use HTTPS in production.
The Shop API never returns tokens in JSON. Existing users must sign in again.

On a 401 from a protected request, POST /shop/auth/refresh with no body.
Retry the original request once after a successful refresh. Redis rotates
the pair atomically, so share one refresh request across pending calls.
POST /shop/auth/logout with no body to revoke the current device session.
Other device sessions remain active. No Authorization header is required.

Authentication attempts share a Redis limit of 5 per
minute per client IP. JSON responses follow the [v1 contract](#v1-response-examples).

### Shop endpoints

OWNER can use every endpoint. Additional roles below are inferred from the
supplied page permissions. Inventory means INVENTORY_MANAGER.

| Method and path | Query or payload | Additional roles |
| --- | --- | --- |
| GET /staff | Staff without PINs | None |
| GET /shop/users/contact | email or phone | None |
| GET /customers | Includes udhar transactions | Manager, cashier, accountant |
| GET /suppliers | Includes transactions | Manager, inventory |
| GET /categories | All categories | Manager, inventory, cashier |
| GET /products/:id | Single product | Manager, inventory, cashier |
| GET /products | page, limit, categoryId, search | Manager, inventory, cashier |
| POST /products | id, name, sku and optional product fields | Manager, inventory |
| PATCH or DELETE /products/:id | Partial product for PATCH | Manager, inventory |
| GET /inventory/batches | storeId | Manager, inventory |
| GET /inventory/stock-movements | storeId, productId | Manager, inventory |
| GET /sales | storeId | Manager, cashier, accountant |
| POST /sales | id, invoiceNumber, storeId, sale fields and items | Manager, cashier |
| GET /purchase-orders | storeId | Manager, inventory, accountant |
| GET /reports/summary | storeId filters sales and expenses only | Manager, accountant |
| GET or POST /activity-logs | GET accepts page and limit. POST accepts action, details and optional id | Manager |

The sales endpoint stores submitted totals and nested items atomically.
It does not recalculate totals, deduct stock or change customer balances.
Low stock means stock at or below 10 across all products. The audit endpoint
derives the actor and role from the session.

For the integration test set SHOP_TEST_DATABASE_URL to a reachable local
PostgreSQL test database and SHOP_TEST_REDIS_URL to a local Redis test instance. Run
`npx jest --config test/jest-e2e.json --runInBand test/shop.e2e-spec.ts`.
It uses a temporary schema and a unique Redis key prefix.

## V1 response examples

Use the HTTP status to identify the outcome. Reads return success and data.
Writes can also return a message. An empty result is null for a single value
or an empty array for a collection. GET /products/p1 returns the same
data as the create example without the message. Dates are UTC ISO strings.
Monetary amounts are decimal strings in the original currency unit.

Collection queries accept page (default 1) and limit (default 20, maximum 100).
The total counts all matching rows before pagination. Search products by
name, SKU or barcode with GET /products?search=tea&page=1&limit=20.
Nested validation fields use dot paths such as items.0.quantity.

### 201 Created ? POST /products

```json
{
  "success": true,
  "message": "Product created",
  "data": {
    "id": "p1",
    "name": "Tea",
    "sku": "TEA-1",
    "barcode": null,
    "categoryId": null,
    "brand": null,
    "description": null,
    "image": null,
    "purchasePrice": "0",
    "sellingPrice": "12.5",
    "mrp": "0",
    "taxRate": 0,
    "stock": 4,
    "minStock": 10,
    "reorderQuantity": 20,
    "unit": "pcs",
    "supplierId": null,
    "location": null,
    "hasVariants": false,
    "hasBatches": false,
    "status": "IN_STOCK",
    "avgDailySales": 0,
    "storeStocks": null,
    "createdAt": "2026-12-18T04:15:00.000Z",
    "updatedAt": "2026-12-18T04:15:00.000Z",
    "category": null,
    "supplier": null
  }
}
```

### 200 OK ? GET /categories?page=1&limit=1

```json
{
  "success": true,
  "data": [
    {
      "id": "cat_dairy",
      "name": "Dairy & Bakery",
      "icon": "??",
      "color": "#10B981"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 1,
    "total": 7,
    "totalPages": 7
  }
}
```

### 400 Bad Request ? GET /products?limit=101

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input",
    "details": [
      {
        "field": "limit",
        "message": "limit must not be greater than 100"
      }
    ]
  }
}
```

### 401 Unauthorized ? GET /products

```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Missing session or access cookie"
  }
}
```

### 404 Not Found ? GET /products/missing

```json
{
  "success": false,
  "error": {
    "code": "NOT_FOUND",
    "message": "Record not found"
  }
}
```

### 409 Conflict ? POST /products

```json
{
  "success": false,
  "error": {
    "code": "CONFLICT",
    "message": "A record with this value already exists",
    "details": [
      {
        "field": "sku",
        "message": "Already in use"
      }
    ]
  }
}
```
