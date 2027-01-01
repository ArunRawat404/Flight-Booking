const { validateEnv } = require("./config/env_validator");

validateEnv();

const rateLimit = require("express-rate-limit");
const express = require("express");
const cors = require("cors");
const { StatusCodes } = require("http-status-codes");
const { createProxyMiddleware } = require("http-proxy-middleware");

const { ServerConfig } = require("./config");
const { errorResponse } = require("./utils/common");
const apiRoutes = require("./routes");
const { AuthRequestMiddlewares, ErrorMiddlewares } = require("./middlewares");
const setForwardHeaders = require("./utils/helpers/forward_headers");

const app = express();
app.set("trust proxy", ServerConfig.TRUST_PROXY);

const corsOptions = {
    origin: ServerConfig.CORS_ALLOWED_ORIGIN,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "x-access-token", "x-idempotency-key"],
    exposedHeaders: ["x-idempotency-key"],
    optionsSuccessStatus: StatusCodes.NO_CONTENT
};

app.use(cors(corsOptions));

function upstreamProxy(serviceName, target, prefix) {
    return createProxyMiddleware({
        target,
        changeOrigin: true,
        pathRewrite: { [`^${prefix}`]: "" },
        timeout: 15000,
        proxyTimeout: 15000,
        xfwd: true,
        onProxyReq: setForwardHeaders,
        onError: (err, req, res) => {
            console.error(`Proxy error for ${req.method} ${req.originalUrl} -> ${target}: ${err.code || err.message}`);

            // A websocket/upgrade failure hands back a raw socket, which has no
            // `status`. Destroy it instead of throwing inside the error handler.
            if (!res || typeof res.status !== "function") {
                if (res && typeof res.destroy === "function") res.destroy();
                return;
            }
            if (res.headersSent) {
                res.end();
                return;
            }

            // `res` is the Express response, so the CORS headers set by the
            // middleware above are already on it and survive this write.
            res.status(StatusCodes.BAD_GATEWAY).json(errorResponse(
                {
                    explanation: `${serviceName} is unreachable at ${target} (${err.code || err.message}). The Gateway could not forward ${req.method} ${req.originalUrl}.`,
                    statusCode: StatusCodes.BAD_GATEWAY
                },
                `${serviceName} unavailable`
            ));
        }
    });
}

app.options("*", cors(corsOptions));

const limiter = rateLimit({
    windowMs: ServerConfig.RATE_LIMIT_WINDOW_MS,
    max: ServerConfig.RATE_LIMIT_MAX_REQUESTS,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.method === "OPTIONS",
    handler: (req, res) => {
        // CORS headers are already on `res` from the middleware above, so the
        // browser can read this body instead of reporting an opaque CORS error.
        res.status(StatusCodes.TOO_MANY_REQUESTS).json(errorResponse(
            {
                explanation: `Request limit exceeded: more than ${ServerConfig.RATE_LIMIT_MAX_REQUESTS} requests in ${ServerConfig.RATE_LIMIT_WINDOW_MS} ms from this IP address. Retry after the window elapses.`,
                statusCode: StatusCodes.TOO_MANY_REQUESTS
            },
            "Too many requests"
        ));
    }
});

// Apply the rate limiting middleware to all requests
app.use(limiter);

/** 
Proxy
Client -> API Gateway(localhost:5000) -> Flight Service or Booking Service
**/
// Internal apis of a service are not for the outside
app.use(["/flightsService/api/v1/internal", "/bookingService/api/v1/internal"], ErrorMiddlewares.notFound);

// Seats change only when someone books, and the booking service calls the flight service directly for that
app.patch("/flightsService/api/v1/flights/:id/seats", (req, res) => {
    res.status(StatusCodes.FORBIDDEN).json(errorResponse(
        { explanation: "Seats can only be changed by making a booking", statusCode: StatusCodes.FORBIDDEN }
    ));
});

app.use("/flightsService", AuthRequestMiddlewares.checkFlightAccess, upstreamProxy("Flight Service", ServerConfig.FLIGHT_SERVICE, "/flightsService"));
app.use("/bookingService", AuthRequestMiddlewares.checkAuth, upstreamProxy("Booking Service", ServerConfig.BOOKING_SERVICE, "/bookingService"));

app.use("/api", express.json(), express.urlencoded({ extended: true }), apiRoutes);

app.use(ErrorMiddlewares.notFound);
app.use(ErrorMiddlewares.handleError);

app.listen(ServerConfig.PORT, () => {
    console.log(`Server is up and running on PORT ${ServerConfig.PORT}`);
});
