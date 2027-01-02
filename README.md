# Flight Booking

Full stack flight booking app. The backend is made of small Node.js services behind one API gateway, and the frontend is in React.

Search flights, book seats, pay, get an email, see your trips and cancel them. Admin and flight company users can add flights, airports, cities and airplanes.

**Try it without an account:** click "Try the demo" on the home page. You get your own temporary account with sample trips, where you can book, pay with a test card, cancel, and manage flights as an admin.

<p align="center">
  <a href="docs/demo-desktop.mp4"><img src="docs/demo-desktop.gif" width="76%" alt="Demo on a computer: sign in and sign up pages, try the demo, book and pay, cancel a trip, edit and cancel a flight as admin"></a>
  <a href="docs/demo-phone.mp4"><img src="docs/demo-phone.gif" width="21.9%" alt="The same demo on a phone"></a>
</p>
<p align="center"><sub>The same tour on a computer and on a phone. Click one to open it as a video.</sub></p>

## How it works

```
React frontend
      |
  API Gateway ------> Flight Service ------> MySQL
  (login, roles,           ^
   rate limit)             | take / return seats
      |                    |
      +-------------> Booking Service -----> MySQL
                           |
                        RabbitMQ ----------> Notification Service ----> Gmail
```

| Folder | What it does |
|---|---|
| `frontend` | React, TypeScript, Tailwind CSS, Vite |
| `backend/Flight-API-Gateway` | Sign up, sign in, roles, CORS, rate limit, and forwards requests to the services |
| `backend/Flight-Service` | Flights, airports, cities, airplanes, seats and search |
| `backend/Flight-Booking-Service` | Bookings, payments, cancellation, and a cron job for unpaid bookings |
| `backend/Flight-Notification-Service` | Sends emails from the RabbitMQ queue |
| `tests/e2e` | Tests the whole backend together |
| `docs` | System design and diagram |

Every service has the same structure: `routes` → `middlewares` → `controllers` → `services` → `repositories` → `models`.

## Run it

You need Docker, and Node.js 20 or newer for the frontend.

```bash
cp .env.example .env        # change the passwords and keys inside
docker compose up -d --build
```

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open http://localhost:5173. Sample cities, airports and flights are added on the first start.

To make a user admin, run this after signing up:

```bash
docker compose exec mysql sh -c 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" flight_gateway_db -e "INSERT INTO User_Roles (UserId, RoleId, createdAt, updatedAt) SELECT u.id, r.id, NOW(), NOW() FROM Users u, Roles r WHERE u.email = \"you@example.com\" AND r.name = \"admin\""'
```

Emails need a Gmail app password in `.env`. Without it everything else still works, and the emails end up in the `notification-queue.failed` queue.

## API

All requests go to the gateway at `http://localhost:5000`. Send the token from sign in as `x-access-token`.

| Method and path | Who | |
|---|---|---|
| `POST /api/v1/user/signup`, `/signin` | everyone | `email`, `password` |
| `POST /api/v1/user/demo` | everyone | starts a temporary demo account |
| `POST /api/v1/user/role` | admin | `id`, `role` |
| `GET /flightsService/api/v1/flights` | everyone | filters: `trips=DEL-BOM`, `price=3000-6000`, `travelers`, `tripDate=2027-01-20`, `sort=price_ASC` |
| `GET /flightsService/api/v1/flights/:id`, `/airports`, `/cities`, `/airplanes` | everyone | |
| `POST /flightsService/api/v1/flights`, `/airports`, `/cities`, `/airplanes` | admin, flight company | |
| `PATCH /flightsService/api/v1/flights/:id` | admin, flight company | `price`, `boardingGate` |
| `POST /flightsService/api/v1/flights/:id/cancel` | admin, flight company | cancels and refunds all its bookings |
| `GET /bookingService/api/v1/bookings` | logged in user | own bookings only |
| `POST /bookingService/api/v1/bookings` | logged in user | `flightId`, `noOfSeats` |
| `POST /bookingService/api/v1/bookings/payments` | logged in user | `bookingId`, `totalCost`, and a new `x-idempotency-key` header for every payment |
| `POST /bookingService/api/v1/bookings/:id/cancel` | logged in user | |

Payment is a demo, no real money or card is used.

## Some decisions

- **Two people want the last seat:** the flight row is locked while seats change, so only one of them gets it.
- **Paying twice:** each payment has an idempotency key and each booking can have only one payment. Both are unique in the database, so it also holds when requests come at the same time.
- **Unpaid bookings:** seats are held for 5 minutes, then a cron job cancels the booking and returns them.
- **Who is the user:** the gateway checks the token and tells the services the user id. Services accept requests only with a shared internal key, and never take the user id from the request body.
- **Cancelled flights:** new bookings are stopped first, then the old ones are cancelled and refunded. A booking which is being saved at that moment is waited for, so nobody is left with a seat on a cancelled flight.
- **Demo accounts:** every visitor gets a separate account, so visitors never see or break each other's data. A demo user can change only their own flights, and airports, cities and airplanes are view only. The account and everything it added is removed after 24 hours.
- **Emails:** they go through a queue, so booking works even when email is down. A failed email is tried 3 times and then kept in a separate queue.

## Putting it online

Set these in `.env`: `CORS_ALLOWED_ORIGIN` to the address of the frontend, and `TRUST_PROXY=1` when the gateway is behind a proxy (most hosting sites), otherwise all visitors share one rate limit. Keep `SAMPLE_FLIGHTS=true` to always have flights for the next 14 days.

## Tests

```bash
npm install && npm test     # inside a service or the frontend
```

Two Flight Service test files need its database. Start docker compose, copy `.env.example` to `.env` in that service with the same database password, and create the test tables once with `NODE_ENV=test npx sequelize-cli db:migrate`.

End to end, with its own empty database and no real emails:

```bash
docker compose -f docker-compose.yml -f docker-compose.test.yml up -d --build --wait
node tests/e2e/run.js
docker compose -f docker-compose.yml -f docker-compose.test.yml down -v
```

## Still to do

- [ ] Test sending emails with a real Gmail account
- [ ] Fix the last moderate `npm audit` warnings, when Sequelize releases a fix
- [ ] Seat selection
- [ ] Test payment gateway
