# Security Report — Smart Food Management System

## 1. Authentication & Password Security
- **Password Hashing**: Direct `bcrypt` hashing with per-password random salts (`app/utils/security.py`).
- **JWT Tokens**: Signed with `HS256` using `SECRET_KEY` from environment variables; configurable expiry (`ACCESS_TOKEN_EXPIRE_MINUTES`).
- **Login Rate Limiting**: In-process sliding-window rate limiter on `POST /api/auth/login` allowing at most **10 attempts per 60 seconds per client IP**, returning `HTTP 429` with `Retry-After` header.

## 2. Authorization & RBAC
- Role-based FastAPI dependencies (`get_current_active_user`, `require_role`) enforce strict separation between `food_provider`, `ngo`, `volunteer`, and `admin`.
- **Ownership Checks**:
  - Providers can only update/delete their own food items, decide requests on their own surplus, and schedule pickups for their own food.
  - NGOs can only view/cancel their own requests and confirm their own deliveries.
  - Users can only access their own `/api/users/me/provider-profile` and `/api/users/me/ngo-profile`.
  - Report downloads (`GET /api/reports/{report_type}`) enforce per-report-type role allowlists (`REPORT_ALLOWED_ROLES`).

## 3. Transport & HTTP Security Headers
Middleware in `app/main.py` attaches:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `X-XSS-Protection: 1; mode=block`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Strict-Transport-Security: max-age=63072000; includeSubDomains` (when `APP_ENV != "development"`)
- Strict CORS origin allowlist via `ALLOWED_ORIGINS`.

## 4. Input & File Hygiene
- All request bodies validated via Pydantic schemas (positive quantities, valid enums, email validation).
- PDF generation (`fpdf2`) sanitizes text to Latin-1 safely.
- `.env` is excluded via `.gitignore`; only `.env.example` templates are committed.
