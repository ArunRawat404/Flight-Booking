const { validateEnv } = require("./config/env_validator");

validateEnv();

const express = require("express");

const { ServerConfig, Logger } = require("./config");
const apiRoutes = require("./routes");
const { ErrorMiddlewares } = require("./middlewares");
const { addSampleFlights } = require("./utils/common/sample_flights");

const app = express();

// app.use() is going to register a middleware for all the upcoming routes that are mentioned below it.

// By default ExpressJS does not know how to read the req.body, we need to mention ExpressJS that in the incoming request, if there is a `req.body` read it like a JSON
app.use(express.json());

app.use(express.urlencoded({ extended: true }));

// whenever we get a url that starts with /api will redirect all request to apiRoutes
app.use("/api", apiRoutes);

app.use(ErrorMiddlewares.notFound);
app.use(ErrorMiddlewares.handleError);

// The seeder adds them on start, this keeps adding the next day while the server runs
function keepSampleFlights() {
    const SIX_HOURS = 6 * 60 * 60 * 1000;
    setInterval(async () => {
        try {
            const added = await addSampleFlights();
            if (added > 0) Logger.info(`Added ${added} sample flights`);
        } catch (error) {
            Logger.error(`Could not add sample flights: ${error.message}`);
        }
    }, SIX_HOURS);
}

app.listen(ServerConfig.PORT, () => {
    console.log(`Server is up and running on PORT ${ServerConfig.PORT}`);
    if (ServerConfig.SAMPLE_FLIGHTS) keepSampleFlights();
});
