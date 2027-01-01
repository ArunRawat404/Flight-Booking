const { validateEnv } = require("./config/env_validator");

validateEnv();

const express = require("express");

const { ServerConfig, Queue, Logger } = require("./config");
const apiRoutes = require("./routes");
const { ErrorMiddlewares } = require("./middlewares");
const CRON = require("./utils/common/cron_job");

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// whenever we get a url that starts with /api will redirect all request to apiRoutes
app.use("/api", apiRoutes);

app.use(ErrorMiddlewares.notFound);
app.use(ErrorMiddlewares.handleError);

async function start() {
    try {
        await Queue.connectQueue();
        Logger.info("Queue connected");
    } catch (error) {
        Logger.error(
            `Queue unavailable at startup, continuing without notifications: ${error.message}`
        );
    }

    app.listen(ServerConfig.PORT, () => {
        Logger.info(`Server is up and running on PORT ${ServerConfig.PORT}`);
        console.log(`Server is up and running on PORT ${ServerConfig.PORT}`);
        CRON();
    });
}

start();
