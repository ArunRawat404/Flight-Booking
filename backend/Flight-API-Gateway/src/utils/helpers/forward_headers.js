const { ServerConfig } = require("../../config");

/**
 * Tells the services who the logged in user is.
 * Services trust these headers, so whatever the client sent in them is removed first.
 */
function setForwardHeaders(proxyReq, req) {
    proxyReq.removeHeader("x-user-id");
    proxyReq.removeHeader("x-access-token");

    proxyReq.setHeader("x-internal-token", ServerConfig.INTERNAL_API_KEY);
    if (req.user) {
        proxyReq.setHeader("x-user-id", String(req.user.id));
    }
}

module.exports = setForwardHeaders;
