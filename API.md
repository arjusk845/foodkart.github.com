# FoodKart API

## Public

- `GET /api/db` — public shop data; sensitive admin and application records are excluded.
- `POST /api/db` — customer/local data sync.

## Delivery Partner

- `POST /api/delivery/otp/send`
- `POST /api/delivery/otp/verify`
- `POST /api/delivery/application` — draft or submit
- `GET /api/delivery/application`

## Restaurant Partner

- `POST /api/restaurant/otp/send`
- `POST /api/restaurant/otp/verify`
- `POST /api/restaurant/application` — draft or submit
- `GET /api/restaurant/application`

## Owner / Super Admin

- `GET /api/admin/setup-status`
- `POST /api/admin/login`
- `POST /api/admin/logout`
- `POST /api/admin/pin`
- `GET /api/admin/session`
- `GET /api/admin/db`
- `POST /api/admin/db`
- `GET /api/admin/audit`
- `GET /api/admin/delivery/applications`
- `POST /api/admin/delivery/application/:id`
- `GET /api/admin/restaurant/applications`
- `POST /api/admin/restaurant/application/:id`

Admin APIs require an HttpOnly authenticated session. Partner APIs require a verified mobile session.
