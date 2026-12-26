# Availability is worked out, never stored

A copy records its physical condition and a loan records who has it. Whether the copy is available follows from the two, so there is deliberately no `on_loan` condition and no counter: the same fact written in two places is how they come to disagree, and a pupil would be sent to an empty shelf.

The rule is one SQL fragment, `AVAILABLE_COPY`, used by the catalogue, the dashboard and the desk alike. A unique partial index makes a second open loan on one copy impossible, whatever the application does.
