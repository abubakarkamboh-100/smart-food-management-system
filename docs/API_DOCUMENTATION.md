# API Documentation — Smart Food Management System

Interactive Swagger UI is served at `/docs` and ReDoc at `/redoc` when the FastAPI server is running.

## Endpoint Groups (10 Routers, 59 Routes)

1. **Authentication (`/api/auth`)**
   - `POST /api/auth/register` — Register user + role profile (`food_provider`, `ngo`, `volunteer`)
   - `POST /api/auth/login` — OAuth2 password form login returning JWT access token (rate-limited: 10 req / 60s per IP)
   - `GET /api/auth/me` — Get authenticated user profile
2. **Users (`/api/users`)**
   - `GET /api/users/me/provider-profile`, `PUT /api/users/me/provider-profile`
   - `GET /api/users/me/ngo-profile`, `PUT /api/users/me/ngo-profile`
   - `PUT /api/users/me/volunteer-profile`, `PUT /api/users/me/ngo-preferences`
3. **Food Inventory (`/api/food`)**
   - `POST /api/food/`, `GET /api/food/my`, `PATCH /api/food/{id}`, `DELETE /api/food/{id}`
4. **Surplus & Smart Matching (`/api/surplus`)**
   - `POST /api/surplus/`, `GET /api/surplus/`, `GET /api/surplus/{id}/match`, `DELETE /api/surplus/{id}`
5. **Donation Requests (`/api/donations`)**
   - `POST /api/donations/`, `GET /api/donations/my`, `GET /api/donations/incoming`, `POST /api/donations/{id}/decision`, `POST /api/donations/{id}/cancel`
6. **Pickup, Delivery & Route Optimization (`/api/pickup`)**
   - `POST /api/pickup/schedules`, `GET /api/pickup/schedules`
   - `GET /api/pickup/tasks`, `POST /api/pickup/tasks/{id}/accept`, `PATCH /api/pickup/tasks/{id}/status`, `POST /api/pickup/tasks/{id}/confirm`
   - `GET /api/pickup/route-optimization` — Greedy nearest-neighbor stop ordering vs. FIFO baseline
7. **Admin (`/api/admin`)**
   - `GET /api/admin/stats`, `GET /api/admin/users`, `PATCH /api/admin/users/{id}/status`, `GET /api/admin/verifications`, `PATCH /api/admin/verifications/{id}`, `GET /api/admin/food`, `GET /api/admin/complaints`, `PATCH /api/admin/complaints/{id}`
8. **Notifications (`/api/notifications`)**
   - `GET /api/notifications/`, `PATCH /api/notifications/{id}/read`, `PATCH /api/notifications/read-all`
9. **Analytics, Prediction & Maps (`/api/analytics`)**
   - `GET /api/analytics/overview?period=all|daily|weekly|monthly|yearly` (Admin)
   - `GET /api/analytics/impact?period=...` (Authenticated)
   - `GET /api/analytics/demand-prediction?horizon_days=7&category=...` (Admin / NGO / Provider)
   - `GET /api/analytics/matching-comparison` (Admin / Provider)
   - `GET /api/analytics/map-data` (Authenticated)
10. **Reports (`/api/reports`)**
    - `GET /api/reports/{report_type}?format=csv|pdf` (`donations`, `distribution`, `expiry`, `ngo-activity`, `provider-activity`, `volunteer-delivery`, `impact`, `matching-comparison`)
11. **Health (`/health`)**
    - `GET /health` — Service & database connectivity status
