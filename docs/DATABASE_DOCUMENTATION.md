# Database Documentation — Smart Food Management System

## 1. Engine & Migrations
- **Database**: PostgreSQL 17 (local development) / Neon PostgreSQL (production free tier)
- **ORM**: SQLAlchemy 2.x
- **Migrations**: Alembic (`backend/alembic/versions/20261129_1405_48c2b09f9da1_initial_schema.py`)

## 2. Normalized Tables (15 Tables)

| # | Table | Purpose | Key Relationships |
|---|---|---|---|
| 1 | `users` | Authentication & base user identity (`food_provider`, `ngo`, `volunteer`, `admin`) | Parent of profile tables, `notifications`, `audit_logs` |
| 2 | `donor_profiles` | Food provider business metadata & coordinates (`latitude`, `longitude`) | `user_id` -> `users.id` (1:1) |
| 3 | `organization_profiles` | NGO organization metadata, `capacity`, `verification_status`, coordinates | `user_id` -> `users.id` (1:1) |
| 4 | `volunteer_profiles` | Volunteer availability, vehicle info, coordinates | `user_id` -> `users.id` (1:1) |
| 5 | `food_items` | Food inventory with `category`, `quantity`, `expiry_datetime`, `status` | `provider_id` -> `users.id` |
| 6 | `inventory_transactions` | Stock adjustments / audit trail on `food_items` | `food_item_id` -> `food_items.id` |
| 7 | `surplus_food` | Surplus food batches flagged for donation | `food_item_id` -> `food_items.id` |
| 8 | `donation_requests` | NGO requests for surplus batches (`pending`, `approved`, `rejected`, `completed`, `cancelled`) | `surplus_food_id` -> `surplus_food.id`, `requester_id` -> `users.id` |
| 9 | `pickup_schedules` | Provider-confirmed pickup windows (`scheduled_at`) | `donation_request_id` -> `donation_requests.id` |
| 10 | `delivery_tasks` | Volunteer delivery lifecycle (`available` -> `assigned` -> `picked_up` -> `in_transit` -> `delivered`) | `pickup_schedule_id` -> `pickup_schedules.id`, `volunteer_id` -> `users.id` |
| 11 | `delivery_confirmations` | NGO receipt confirmation & condition notes | `delivery_task_id` -> `delivery_tasks.id`, `confirmed_by` -> `users.id` |
| 12 | `ngo_preferences` | Preferred food categories, max distance, storage capability | `organization_id` -> `organization_profiles.id` |
| 13 | `notifications` | Role-based & event-driven in-app alerts with `is_read` | `user_id` -> `users.id` |
| 14 | `complaints` | User-submitted issues & admin resolution status | `reporter_id` -> `users.id` |
| 15 | `audit_logs` | Security and administrative action trail | `user_id` -> `users.id` |
