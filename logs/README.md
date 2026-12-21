# Capture logs

`server.js` creates `hits.log` here on the first capture. The directory is created automatically if it is missing.

Each `HIT` contains the capture ID, brand, username, password, IP, user agent, and UTC timestamp. A `SESSION` entry uses the same capture ID and contains up to 3000 characters of cookies. Entries end with `---`.

Telegram can be unavailable or unset without losing disk hits. Session entries are delivered to Telegram first and appended to disk second. Protect this directory: it contains passwords and authenticated session cookies.
