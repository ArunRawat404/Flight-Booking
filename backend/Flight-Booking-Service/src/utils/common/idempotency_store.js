// Remembers the keys of successful payments, so the same payment is not taken twice
const KEY_LIFETIME_MS = 15 * 60 * 1000;

const keys = new Map();

function removeExpired() {
    const cutoff = Date.now() - KEY_LIFETIME_MS;
    for (const [key, savedAt] of keys) {
        if (savedAt <= cutoff) keys.delete(key);
    }
}

function has(key) {
    removeExpired();
    return keys.has(key);
}

function record(key) {
    removeExpired();
    keys.set(key, Date.now());
}

function clear() {
    keys.clear();
}

module.exports = {
    has,
    record,
    clear
};
