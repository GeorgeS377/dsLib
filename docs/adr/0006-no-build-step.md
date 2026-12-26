# Pages are rendered on the server, and nothing is built

Templates, one stylesheet per interface and one script, all served exactly as they are written. The person updating a school's server runs `git pull`, `npm ci` and a restart, and there is no compiled output to be missing, stale or different from the source.

## Consequences

- The security policy can forbid inline script and inline style outright, because we never need either.
- Every page has to work as links and forms first. The script only saves a round trip.
- The version in an asset's address is worked out when the server starts, since there is no build to do it in.
