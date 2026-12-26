# Setup is an open page, with no code to enter

Whoever reaches a new library first can claim it. The obvious fix is a one-time code printed on the server, and we chose not to have one: a new library holds nothing worth taking, and the code would have to travel from an operator to a teacher on the one day when everything else is already unfamiliar.

What has to be right instead is that the page stops existing the moment there is an account, and that a claim is visible: it is written to the audit log, and the server says at every start whether the library is still unclaimed.

## Consequences

- Everything on that page is reachable by strangers until then, including the icon upload, which is why images are measured before they are decoded.
- If the wrong person gets there first, `create-admin` and a deactivation put it right.
