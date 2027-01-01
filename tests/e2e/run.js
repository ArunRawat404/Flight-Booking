// End to end test of the whole backend, through the gateway like a real user.
//   docker compose -f docker-compose.yml -f docker-compose.test.yml up -d --build --wait
//   node tests/e2e/run.js
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const GATEWAY = "http://127.0.0.1:15000";
const EMAILS = path.join(__dirname, "captured/emails.jsonl");
const FAIL_EMAILS = path.join(__dirname, "captured/FAIL");
const DAY = 24 * 60 * 60 * 1000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const docker = (...args) => execFileSync("docker", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
const container = (service) => `flight-booking-test-${service}-1`;
const isRunning = (service) => docker("inspect", container(service), "--format", "{{.State.Running}}") === "true";
const sql = (query) => docker("exec", container("mysql"), "sh", "-c", 'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -N -e "$0"', query);
const unique = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const airportCode = () => Array.from({ length: 3 }, () => String.fromCharCode(65 + Math.floor(Math.random() * 26))).join("");

async function waitFor(check, seconds = 20) {
    for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(200)) {
        if (await check()) return true;
    }
    return false;
}

async function request(method, url, { body, token, headers } = {}) {
    try {
        const res = await fetch(GATEWAY + url, {
            method,
            headers: { "Content-Type": "application/json", ...(token && { "x-access-token": token }), ...headers },
            body: body && JSON.stringify(body),
            signal: AbortSignal.timeout(10000)
        });
        const json = await res.json();
        return { status: res.status, data: json.data, error: String(json.error?.explanation ?? ""), headers: res.headers };
    } catch (error) {
        return { status: error.name };
    }
}

let passed = 0;
const failures = [];
function check(name, ok, got) {
    if (ok) passed++;
    else failures.push(name);
    console.log(`${ok ? "  ok  " : " FAIL "} ${name}${ok ? "" : ` (got ${JSON.stringify(got)})`}`);
}

async function createUser(role) {
    const email = `${unique()}@example.com`;
    const user = (await request("POST", "/api/v1/user/signup", { body: { email, password: "secret-12345" } })).data;
    if (role) {
        sql(`INSERT INTO flight_gateway_db.User_Roles (UserId, RoleId, createdAt, updatedAt)
             SELECT ${user.id}, id, NOW(), NOW() FROM flight_gateway_db.Roles WHERE name = '${role}'`);
    }
    return user;
}

(async () => {
    fs.rmSync(FAIL_EMAILS, { force: true });
    const [company, user, stranger] = [await createUser("flight_company"), await createUser(), await createUser()];
    const flights = "/flightsService/api/v1", bookings = "/bookingService/api/v1/bookings";

    const add = (type, body, token = company.token) => request("POST", `${flights}/${type}`, { body, token });
    const city = (await add("cities", { name: `City ${unique()}` })).data;
    const [from, to] = [airportCode(), airportCode()];
    await add("airports", { name: from, code: from, cityId: city.id });
    await add("airports", { name: to, code: to, cityId: city.id });
    const airplane = (await add("airplanes", { modelNumber: `a${unique()}`, capacity: 180 })).data;

    const flightBody = (changes) => ({
        flightNumber: "E2E-1", airplaneId: airplane.id, departureAirportId: from, arrivalAirportId: to,
        departureTime: new Date(Date.now() + 2 * DAY), arrivalTime: new Date(Date.now() + 2 * DAY + 7200000),
        price: 4000, totalSeats: 100, boardingGate: "A1", ...changes
    });
    const addFlight = async (changes) => (await add("flights", flightBody(changes))).data;
    const seatsLeft = async (flight) => (await request("GET", `${flights}/flights/${flight.id}`)).data.totalSeats;
    const book = (flight, noOfSeats = 1, who = user) => request("POST", bookings, { token: who.token, body: { flightId: flight.id, noOfSeats } });
    const pay = (booking, { key = unique(), who = user, totalCost = booking.totalCost } = {}) => request("POST", `${bookings}/payments`, {
        token: who.token, headers: { "x-idempotency-key": key }, body: { bookingId: booking.id, totalCost }
    });
    const cancel = (booking, who = user) => request("POST", `${bookings}/${booking.id}/cancel`, { token: who.token });
    const statusOf = async (booking) => (await request("GET", bookings, { token: user.token })).data.find((b) => b.id === booking.id)?.status;
    const makeOld = (booking, minutes) => sql(`UPDATE flight_booking_db.Bookings SET createdAt = NOW() - INTERVAL ${minutes} MINUTE WHERE id = ${booking.id}`);
    const emailsTo = (who, subject) => !fs.existsSync(EMAILS) ? 0 : fs.readFileSync(EMAILS, "utf8").trim().split("\n")
        .map((line) => JSON.parse(line)).filter((mail) => mail.to === who.email && mail.subject === subject).length;
    let res;

    console.log("\nFlight search");
    const cheap = await addFlight();
    await addFlight({ price: 9000, totalSeats: 2, departureTime: new Date(Date.now() + 5 * DAY), arrivalTime: new Date(Date.now() + 5 * DAY + 7200000) });
    const search = async (filters = "") => (await request("GET", `${flights}/flights?trips=${from}-${to}${filters}`)).data;
    check("finds flights by route with airplane, airport and city", (await search()).length === 2 && (await search())[0].departureAirport.city.name === city.name);
    check("filters by price", (await search("&price=3000-5000")).length === 1);
    check("filters by travelers", (await search("&travelers=5")).length === 1);
    const day = new Date(Date.now() + 2 * DAY).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    check("filters by Indian date", (await search(`&tripDate=${day}`)).length === 1);
    check("sorts by price", (await search("&sort=price_DESC"))[0].price === 9000);
    res = await request("GET", `${flights}/flights?sort=password_ASC`); check("refuses an unknown sort field", res.status === 400, res);
    res = await request("GET", `${flights}/cities`); check("lists cities", res.status === 200, res.status);

    console.log("\nLogin and roles");
    res = await request("POST", "/api/v1/user/signin", { body: { email: user.email, password: "secret-12345" } });
    check("signs in with token and roles, without password", res.status === 200 && res.data.token && res.data.roles[0] === "customer" && !res.data.password, res);
    res = await request("POST", "/api/v1/user/signin", { body: { email: user.email, password: "wrong-12345" } }); check("wrong password gives 401", res.status === 401, res);
    res = await request("POST", "/api/v1/user/signup", { body: { email: user.email, password: "secret-12345" } }); check("same email cannot sign up twice", res.status === 400, res);
    res = await add("cities", { name: "x" }); check("flight company can add a city", res.status === 201 || res.status === 409, res);
    res = await request("POST", `${flights}/cities`, { body: { name: "y" } }); check("adding a city needs a login", res.status === 401, res);
    res = await add("cities", { name: "y" }, user.token); check("a customer cannot add a city", res.status === 403, res);
    res = await request("POST", "/api/v1/user/role", { token: user.token, body: { id: user.id, role: "admin" } }); check("a customer cannot become admin", res.status === 403, res);
    res = await request("PATCH", `${flights}/flights/${cheap.id}/seats`, { token: company.token, body: { seats: 50 } }); check("seats cannot be changed from outside", res.status === 403, res);
    const cors = await fetch(`${GATEWAY}/api/v1/health`, { headers: { Origin: "http://localhost:5173" } });
    check("frontend is allowed by CORS", cors.headers.get("access-control-allow-origin") === "http://localhost:5173");
    const direct = docker("exec", container("gateway"), "node", "-e",
        "fetch('http://booking-service:4000/api/v1/bookings',{headers:{'x-user-id':'1'}}).then(r=>console.log(r.status))");
    check("booking service refuses requests which skip the gateway", direct === "401", direct);

    console.log("\nAdding flights");
    for (const [name, changes, status] of [
        ["same airport", { arrivalAirportId: from }, 400], ["unknown airport", { arrivalAirportId: "QQQ1" }, 400],
        ["unknown airplane", { airplaneId: 999999 }, 400], ["more seats than the airplane has", { totalSeats: 181 }, 400],
        ["negative price", { price: -1 }, 400], ["date in the past", { departureTime: "2020-01-01", arrivalTime: "2020-01-02" }, 400]
    ]) {
        res = await add("flights", flightBody(changes)); check(`refuses ${name}`, res.status === status, res);
    }
    res = await add("airports", { name: "dup", code: from, cityId: city.id }); check("duplicate airport gives 409", res.status === 409, res);

    console.log("\nBooking and payment");
    res = await request("POST", bookings, { body: { flightId: cheap.id, noOfSeats: 1 } }); check("booking needs a login", res.status === 401, res);
    res = await request("POST", bookings, { token: user.token, headers: { "x-user-id": String(stranger.id) }, body: { flightId: cheap.id, noOfSeats: 2, userId: stranger.id } });
    const trip = res.data; check("books for the logged in user, whatever user id is sent", res.status === 201 && trip.userId === user.id && trip.totalCost === 8000, res);
    check("takes the seats", await seatsLeft(cheap) === 98, await seatsLeft(cheap));
    for (const seats of [0, -5, 1.5, "abc"]) { res = await book(cheap, seats); check(`refuses ${seats} seats`, res.status === 400, res); }
    res = await book(cheap, 500); check("refuses more seats than left", res.status === 400, res);
    res = await book({ id: 999999 }); check("unknown flight gives 404", res.status === 404, res);
    res = await pay(trip, { who: stranger }); check("a stranger cannot pay it", res.status === 404, res);
    res = await pay(trip, { totalCost: 1 }); check("wrong amount is refused", res.status === 400, res);
    const key = unique();
    const together = await Promise.all([pay(trip, { key }), pay(trip, { key }), pay(trip, { key })]);
    check("same payment sent 3 times together gives the same answer", together.every((r) => r.status === 200 && r.data.status === "booked"), together);
    res = await pay(trip); check("a second payment is refused", res.status === 409, res);
    check("only one payment is saved", sql(`SELECT COUNT(*) FROM flight_booking_db.Payments WHERE bookingId = ${trip.id}`) === "1");
    check("the customer gets one email", await waitFor(() => emailsTo(user, "Flight Booked") === 1), emailsTo(user, "Flight Booked"));
    makeOld(trip, 60); await pay(trip, { who: stranger }); await pay(trip);
    check("an old paid booking stays booked", await statusOf(trip) === "booked", await statusOf(trip));
    check("a stranger does not see it", (await request("GET", `${bookings}?userId=${user.id}`, { token: stranger.token })).data.length === 0);
    const leaving = await addFlight(); sql(`UPDATE flight_service_db.Flights SET departureTime = NOW() - INTERVAL 1 HOUR WHERE id = ${leaving.id}`);
    res = await book(leaving); check("a flight which already left cannot be booked", res.status === 400, res);

    console.log("\nCancelling");
    res = await cancel(trip, stranger); check("a stranger cannot cancel it", res.status === 404, res);
    const clicks = (await Promise.all([cancel(trip), cancel(trip), cancel(trip)])).map((r) => r.status).sort().join();
    check("3 clicks cancel it only once", clicks === "200,409,409", clicks);
    check("seats are back", await seatsLeft(cheap) === 100, await seatsLeft(cheap));
    check("payment is refunded", sql(`SELECT status FROM flight_booking_db.Payments WHERE bookingId = ${trip.id}`) === "refunded");
    check("the customer gets a cancel email", await waitFor(() => emailsTo(user, "Booking Cancelled") === 1));
    const late = (await book(cheap, 3)).data; makeOld(late, 10);
    res = await pay(late); check("paying too late is refused and returns the seats", res.status === 400 && await seatsLeft(cheap) === 100, res);
    const expired = (await book(cheap, 3)).data; makeOld(expired, 10);
    docker("exec", container("booking-service"), "node", "-e", "require('./src/services').BookingService.cancelExpiredBookings().then(() => process.exit())");
    check("cron job cancels unpaid bookings and returns the seats", await statusOf(expired) === "cancelled" && await seatsLeft(cheap) === 100, await seatsLeft(cheap));

    console.log("\nChanging flights, airports and airplanes");
    const findId = (table, where) => sql(`SELECT id FROM flight_service_db.${table} WHERE ${where}`);
    const remove = (type, id) => request("DELETE", `${flights}/${type}/${id}`, { token: company.token });
    res = await remove("airports", findId("Airports", `code = '${from}'`)); check("an airport with flights cannot be deleted", res.status === 409, res);
    res = await remove("airplanes", airplane.id); check("an airplane with flights cannot be deleted", res.status === 409, res);
    res = await remove("cities", city.id); check("a city with airports cannot be deleted", res.status === 409, res);
    const spare = (await add("cities", { name: `Spare ${unique()}` })).data;
    res = await remove("cities", spare.id); check("an unused city can be deleted", res.status === 200, res);

    const flight = await addFlight();
    const edit = (body, token = company.token) => request("PATCH", `${flights}/flights/${flight.id}`, { token, body });
    const cancelFlight = (id, token = company.token) => request("POST", `${flights}/flights/${id}/cancel`, { token });
    const paidTrip = (await book(flight, 2)).data; await pay(paidTrip);
    res = await edit({ price: 1 }, user.token); check("a customer cannot change the price", res.status === 403, res);
    res = await edit({ price: 5500, boardingGate: "C7" }); check("flight company can change price and gate", res.status === 200 && res.data.price === 5500 && res.data.boardingGate === "C7", res);
    check("new bookings use the new price, old ones keep theirs", (await book(flight, 1, stranger)).data.totalCost === 5500 && paidTrip.totalCost === 8000);
    res = await cancelFlight(flight.id, user.token); check("a customer cannot cancel a flight", res.status === 403, res);
    res = await request("POST", `/bookingService/api/v1/internal/flights/${flight.id}/cancel-bookings`, { token: user.token }); check("internal apis are closed from outside", res.status === 404, res);
    res = await cancelFlight(flight.id); check("cancelling the flight cancels both bookings", res.status === 200 && res.data.cancelledBookings === 2 && await statusOf(paidTrip) === "cancelled", res);
    check("the paid one is refunded", sql(`SELECT status FROM flight_booking_db.Payments WHERE bookingId = ${paidTrip.id}`) === "refunded");
    check("both customers get an email", await waitFor(() => emailsTo(user, "Flight Cancelled") === 1 && emailsTo(stranger, "Flight Cancelled") === 1));
    check("it is not in the search anymore", !(await search()).some((f) => f.id === flight.id) && (await search("&includeCancelled=true")).some((f) => f.id === flight.id));
    res = await book(flight); check("it cannot be booked anymore", res.status === 400, res);
    const active = (id) => Number(sql(`SELECT COUNT(*) FROM flight_booking_db.Bookings WHERE flightId = ${id} AND status <> 'cancelled'`));
    for (let round = 1; round <= 3; round++) {
        const busy = await addFlight();
        const booking = Promise.all(Array.from({ length: 15 }, () => book(busy)));
        await sleep(round * 25); await cancelFlight(busy.id);
        const booked = (await booking).filter((r) => r.status === 201).length;
        check(`15 people book while the flight gets cancelled, no booking stays active (round ${round}, ${booked} were booked)`, active(busy.id) === 0, active(busy.id));
    }

    console.log("\nMany people at once");
    for (let round = 1; round <= 3; round++) {
        const last = await addFlight({ totalSeats: 1 });
        const got = (await Promise.all(Array.from({ length: 8 }, () => book(last)))).filter((r) => r.status === 201).length;
        check(`8 people want the last seat, one gets it (round ${round})`, got === 1 && await seatsLeft(last) === 0, got);
    }
    const crowd = await Promise.all(Array.from({ length: 25 }, () => book(cheap)));
    check("25 bookings at once all work", crowd.every((r) => r.status === 201) && await seatsLeft(cheap) === 75, crowd.map((r) => r.status));

    console.log("\nDemo without an account");
    const startDemo = async () => (await request("POST", "/api/v1/user/demo")).data;
    const [demo, other] = await Promise.all([startDemo(), startDemo()]);
    const trips = async (who) => (await request("GET", bookings, { token: who.token })).data;
    const flightsSeenBy = async (who) => (await request("GET", `${flights}/flights?trips=DEL-BLR`, { token: who?.token })).data.map((f) => f.id);
    const sample = (await trips(demo)).find((b) => b.status === "booked");
    check("one click gives a ready account with a paid and a cancelled trip", demo.token && (await trips(demo)).map((b) => b.status).sort().join() === "booked,cancelled", demo);
    check("each visitor gets an own account", demo.id !== other.id && (await trips(other)).every((b) => b.userId === other.id));
    const hidden = sample.flightId;
    check("only the visitor sees their demo flight", (await flightsSeenBy(demo)).includes(hidden) && !(await flightsSeenBy(other)).includes(hidden) && !(await flightsSeenBy()).includes(hidden));
    res = await request("GET", `${flights}/flights/${hidden}`, { token: other.token }); check("others cannot open it either", res.status === 404, res.status);
    res = await book({ id: hidden }, 1, other); check("and cannot book it", res.status === 404, res);
    for (const [name, method, url, body] of [
        ["add an airport", "POST", "airports", { name: "x", code: "XXX", cityId: city.id }], ["delete a city", "DELETE", `cities/${city.id}`],
        ["change a normal flight", "PATCH", `flights/${cheap.id}`, { price: 1 }], ["cancel a normal flight", "POST", `flights/${cheap.id}/cancel`],
        ["cancel the flight of another visitor", "POST", `flights/${(await trips(other))[0].flightId}/cancel`]
    ]) {
        res = await request(method, `${flights}/${url}`, { token: demo.token, body }); check(`a demo user cannot ${name}`, [403, 404].includes(res.status), res);
    }
    res = await request("POST", "/api/v1/user/role", { token: demo.token, body: { id: demo.id, role: "admin" } }); check("a demo user cannot become admin", res.status === 403, res);
    res = await request("POST", `${flights}/internal/demo-users/${other.id}/flights`, { token: demo.token, headers: { "x-service-call": "true" } }); check("a demo user cannot reach internal apis", res.status === 404, res);
    res = await request("GET", `${flights}/flights/${hidden}`, { headers: { "x-service-call": "true" } }); check("nobody can pretend to be a service", res.status === 404, res);
    const own = (await add("flights", flightBody({ flightNumber: "MY-1" }), demo.token)).data;
    check("a demo user can add a flight and book it", (await book(own, 1, demo)).status === 201 && (await book(own, 1, other)).status === 404);
    res = await request("POST", `${flights}/flights/${hidden}/cancel`, { token: demo.token });
    check("cancelling the demo flight refunds the demo trip", res.status === 200 && (await trips(demo)).some((b) => b.id === sample.id && b.status === "cancelled" && b.payment.status === "refunded"), res);
    res = await book(cheap, 2, demo); const before = await seatsLeft(cheap); check("a demo user can book a normal flight", res.status === 201, res);
    sql(`UPDATE flight_gateway_db.Users SET createdAt = NOW() - INTERVAL 2 DAY WHERE id = ${demo.id}`);
    await startDemo();
    const gone = () => sql(`SELECT (SELECT COUNT(*) FROM flight_gateway_db.Users WHERE id = ${demo.id}) + (SELECT COUNT(*) FROM flight_booking_db.Bookings WHERE userId = ${demo.id}) + (SELECT COUNT(*) FROM flight_service_db.Flights WHERE demoUserId = ${demo.id})`) === "0";
    check("old demo data is removed and its seats are free again", await waitFor(gone) && await seatsLeft(cheap) === before + 2, await seatsLeft(cheap));
    check("other visitors keep theirs", (await trips(other)).length === 2);
    await sleep(500); check("demo users get no emails", !fs.readFileSync(EMAILS, "utf8").includes("demo.invalid"));
    const tomorrow = new Date(Date.now() + DAY).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    check("the home page search finds flights", (await request("GET", `${flights}/flights?trips=BLR-DEL&tripDate=${tomorrow}`)).data.length > 0);

    console.log("\nWhen something breaks");
    fs.writeFileSync(FAIL_EMAILS, "");
    const unlucky = await createUser(); await pay((await book(cheap, 1, unlucky)).data, { who: unlucky }); await sleep(800);
    fs.rmSync(FAIL_EMAILS); check("a failed email is sent later", await waitFor(() => emailsTo(unlucky, "Flight Booked") === 1, 10));
    docker("stop", "-t", "2", container("flight-service"));
    res = await book(cheap); check("booking gives a clear error while flight service is down", res.status === 503, res);
    docker("start", container("flight-service"));
    check("and works again after it is back", await waitFor(async () => (await book(cheap)).status === 201));
    docker("restart", "-t", "3", container("rabbitmq"));
    const during = await createUser(); res = await pay((await book(cheap, 1, during)).data, { who: during }); check("payment works while RabbitMQ restarts", res.status === 200, res);
    const after = await createUser();
    const emailed = await waitFor(async () => { await pay((await book(cheap, 1, after)).data, { who: after }); await sleep(1500); return emailsTo(after, "Flight Booked") > 0; }, 40);
    check("emails work again after RabbitMQ is back", emailed);
    const services = ["gateway", "flight-service", "booking-service", "notification-service"];
    check("no service has crashed", services.every(isRunning), services.filter((s) => !isRunning(s)));

    console.log(`\n${passed} passed, ${failures.length} failed${failures.length ? `:\n- ${failures.join("\n- ")}` : ""}`);
    process.exit(failures.length ? 1 : 0);
})();
