# VoyageOS Dataset Imports

VoyageOS is dataset-first. Tourism data is imported into PostgreSQL, the website reads from PostgreSQL, and AI itinerary generation should query PostgreSQL instead of static JSON.

## Multi-Tenant Data Model

VoyageOS separates shared master data from agency-private workspace data.

Shared master catalog:

- countries
- states
- cities
- airports
- hotels and camps
- activities
- restaurants
- destinations
- routes
- reusable packages
- optional shared vehicles and guides

Agency-private data:

- users and employees
- customers
- leads
- bookings
- quotations
- invoices
- payments
- notes
- tasks
- reports

Master catalog rows are owned by the internal `VoyageOS Master Catalog` agency. Agency-specific rows are owned by that agency's own `agency_id`. Catalog APIs return `master catalog + current agency`, while private CRM APIs must return only the current agency.

## Supported Datasets

- Countries
- States
- Cities
- Airports
- Destinations
- Monasteries
- Lakes
- Hotels and camps
- Hotel room and meal-plan rates
- Vehicles
- Taxi routes
- Guides
- Drivers
- Activities
- Restaurants
- Packages
- Supplier catalog
- Imported CRM leads
- Imported customer documents
- Imported invoices
- Imported operations
- AI knowledge base rules

Hotels reuse the existing production hotel tables:

- `hotels`
- `hotel_room_types`
- `hotel_seasonal_rates`
- `hotel_images`

Other dataset types use additive dataset tables created by Alembic.

## File Location

Place files in:

```bash
scripts/imports/data/
```

Example:

```bash
scripts/imports/data/hotels/leh-hotels.csv
scripts/imports/data/vehicles/ladakh-vehicles.xlsx
scripts/imports/data/packages/5n-6d-packages.csv
scripts/imports/data/cities/ladakh-cities.csv
```

For your generated master files, use this mapping:

| File | Folder / dataset type |
| --- | --- |
| `master_hotels.xlsx` | `scripts/imports/data/hotels/` |
| `master_hotel_room_rates.xlsx` | `scripts/imports/data/hotel_room_rates/` |
| `master_vehicles.xlsx` | `scripts/imports/data/vehicles/` |
| `master_routes.xlsx` | `scripts/imports/data/routes/` |
| `master_guides.xlsx` | `scripts/imports/data/guides/` |
| `master_drivers.xlsx` | `scripts/imports/data/drivers/` |
| `master_activities.xlsx` | `scripts/imports/data/activities/` |
| `master_restaurants.xlsx` | `scripts/imports/data/restaurants/` |
| `master_destinations.xlsx` | `scripts/imports/data/destinations/` |
| `master_monasteries.xlsx` | `scripts/imports/data/monasteries/` |
| `master_lakes.xlsx` | `scripts/imports/data/lakes/` |
| `master_packages.xlsx` | `scripts/imports/data/packages/` |
| `master_suppliers.xlsx` | `scripts/imports/data/suppliers/` |
| `master_crm_leads.xlsx` | `scripts/imports/data/crm_leads/` |
| `master_customer_documents.xlsx` | `scripts/imports/data/customer_documents/` |
| `master_invoices.xlsx` | `scripts/imports/data/invoices/` |
| `master_operations.xlsx` | `scripts/imports/data/operations/` |
| `master_ai_knowledge_base.xlsx` | `scripts/imports/data/ai_knowledge_base/` |
| `master_airports.xlsx` | `scripts/imports/data/airports/` |

You can also place files directly in `scripts/imports/data/` with the same `master_<dataset>.xlsx` filename. `import_all.py` recognizes both layouts.

You can also pass a custom path directly to any importer.

## Install Import Dependencies

From `apps/api`:

```bash
.venv/bin/pip install -r requirements.txt
```

The import pipeline uses:

- `openpyxl` for Excel
- `tqdm` for progress bars
- `python-multipart` for API uploads

## Run Migrations

From `apps/api`:

```bash
.venv/bin/alembic upgrade head
```

The dataset migration only creates new tables and indexes. It does not alter or drop existing production tables.

## CLI Import

From the project root:

```bash
python scripts/imports/import_hotels.py
python scripts/imports/import_hotel_room_rates.py
python scripts/imports/import_vehicles.py
python scripts/imports/import_drivers.py
python scripts/imports/import_restaurants.py
python scripts/imports/import_guides.py
python scripts/imports/import_activities.py
python scripts/imports/import_packages.py
python scripts/imports/import_routes.py
python scripts/imports/import_airports.py
python scripts/imports/import_countries.py
python scripts/imports/import_states.py
python scripts/imports/import_cities.py
python scripts/imports/import_destinations.py
python scripts/imports/import_monasteries.py
python scripts/imports/import_lakes.py
python scripts/imports/import_suppliers_master.py
python scripts/imports/import_crm_leads_master.py
python scripts/imports/import_customer_documents_master.py
python scripts/imports/import_invoices_master.py
python scripts/imports/import_operations_master.py
python scripts/imports/import_ai_knowledge_base.py
```

By default, CLI imports go into the shared VoyageOS master catalog so every agency can search and use the same tourism database.

To import every file from category folders:

```bash
python scripts/imports/import_all.py
```

Supported folder layout:

```text
scripts/imports/data/
  countries/*.csv|xlsx
  states/*.csv|xlsx
  cities/*.csv|xlsx
  airports/*.csv|xlsx
  destinations/*.csv|xlsx
  monasteries/*.csv|xlsx
  lakes/*.csv|xlsx
  hotels/*.csv|xlsx
  hotel_room_rates/*.csv|xlsx
  vehicles/*.csv|xlsx
  drivers/*.csv|xlsx
  restaurants/*.csv|xlsx
  guides/*.csv|xlsx
  activities/*.csv|xlsx
  packages/*.csv|xlsx
  routes/*.csv|xlsx
  suppliers/*.csv|xlsx
  crm_leads/*.csv|xlsx
  customer_documents/*.csv|xlsx
  invoices/*.csv|xlsx
  operations/*.csv|xlsx
  ai_knowledge_base/*.csv|xlsx
```

Import only selected categories:

```bash
python scripts/imports/import_all.py --only hotels vehicles routes
```

With a custom file:

```bash
python scripts/imports/import_hotels.py ~/Downloads/ladakh_hotels.xlsx
```

Import into a specific agency workspace instead of the shared master catalog:

```bash
python scripts/imports/import_hotels.py ~/Downloads/contracted_hotels.xlsx \
  --agency-id 00000000-0000-0000-0000-000000000001
```

Update duplicate rows:

```bash
python scripts/imports/import_vehicles.py scripts/imports/data/vehicles.csv --update-existing
```

## Import Features

Every importer supports:

- CSV
- Excel `.xlsx` / `.xlsm`
- UTF-8 / UTF-8 BOM
- Resume-aware import tracking
- Duplicate detection
- Validation
- Batch processing
- Row-level savepoints
- Transaction rollback on fatal failure
- Progress bar
- Import logging

## Upload API

Start FastAPI, then upload with multipart form-data. Dataset management endpoints require an authenticated admin:

- `scope=master` requires `super_admin`
- `scope=agency` requires `super_admin` or `agency_admin`

```bash
POST /api/v1/import/hotels
POST /api/v1/import/countries
POST /api/v1/import/states
POST /api/v1/import/cities
POST /api/v1/import/destinations
POST /api/v1/import/monasteries
POST /api/v1/import/lakes
POST /api/v1/import/hotel_room_rates
POST /api/v1/import/vehicles
POST /api/v1/import/drivers
POST /api/v1/import/restaurants
POST /api/v1/import/guides
POST /api/v1/import/activities
POST /api/v1/import/packages
POST /api/v1/import/routes
POST /api/v1/import/airports
POST /api/v1/import/suppliers
POST /api/v1/import/crm_leads
POST /api/v1/import/customer_documents
POST /api/v1/import/invoices
POST /api/v1/import/operations
POST /api/v1/import/ai_knowledge_base
```

Example:

```bash
curl -F "file=@scripts/imports/data/hotels.csv" \
  -H "Authorization: Bearer <token>" \
  "http://127.0.0.1:8000/api/v1/import/hotels?scope=master"
```

Update duplicates:

```bash
curl -F "file=@scripts/imports/data/vehicles.xlsx" \
  -H "Authorization: Bearer <token>" \
  "http://127.0.0.1:8000/api/v1/import/vehicles?scope=agency&update_existing=true"
```

Use `scope=master` for shared catalog data and `scope=agency` for private agency inventory or negotiated data.

## Import Summary

The API returns:

- `total_rows`
- `processed_rows`
- `inserted_rows`
- `updated_rows`
- `duplicate_rows`
- `error_rows`
- `errors`

Import history is stored in `dataset_imports`.

## Frontend Data Management

Open:

```text
http://127.0.0.1:3000/data-management
```

Features:

- Upload CSV
- Upload Excel
- View import summary
- View dataset statistics
- View import history
- Delete dataset
- Re-import with update existing

The Data Management page is visible to Super Admin and Agency Admin roles.

## Website Reads From PostgreSQL

After import:

- Hotels page reads from `hotels`
- Vehicles API reads from `vehicles`
- Packages API reads from `packages`
- Generic catalog search reads all imported dataset categories from `/api/v1/catalog/{dataset_type}`
- Import statistics read from PostgreSQL counts

Static Ladakh defaults are only fallbacks/demo data. Production dataset-backed pages should query PostgreSQL.

## Search APIs

Vehicles:

```bash
GET /api/v1/vehicles?search=crysta&page=1&page_size=20&sort_by=daily_rate&sort_dir=asc
```

Packages:

```bash
GET /api/v1/packages?search=pangong&days=6
```

Hotels:

```bash
GET /api/v1/hotels?search=leh&destination=Leh&page=1&page_size=20
```

Generic catalog search:

```bash
GET /api/v1/catalog/hotels?search=leh&destination=Leh
GET /api/v1/catalog/vehicles?vehicle_type=Innova&destination=Nubra
GET /api/v1/catalog/routes?search=pangong
GET /api/v1/catalog/activities?location=Leh
GET /api/v1/catalog/cities?search=Leh
```

## AI Access Pattern

Future AI itinerary generation must query PostgreSQL tables before generating a plan:

- `hotels`
- `hotel_room_types`
- `hotel_seasonal_rates`
- `vehicles`
- `guides`
- `activities`
- `routes`
- `packages`
- `airports`

AI should not rely on static JSON for production recommendations.

## Expected Workflow

1. Download tourism datasets.
2. Put CSV/Excel files into `scripts/imports/data/`.
3. Run an importer, for example:

```bash
python scripts/imports/import_all.py
```

4. Open the website.
5. Go to Data Management to verify row counts.
6. Search hotels, vehicles, and packages from PostgreSQL.
7. Use the imported data when creating itineraries, quotes, bookings, vouchers, and future AI plans.
