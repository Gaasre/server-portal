# 11. Better Auth with our own setup

Accepted

## Context

A household needs a first admin, members the admin adds, long sessions and rate-limited sign-in. There is no public sign-up and no email.

## Decision

Better Auth with its admin plugin owns passwords, sessions and rate limiting. Our own `setup` module creates the first admin while no user exists. Only sign-in and sign-out of Better Auth's routes are open.

## Consequences

We do not own password hashing or session code. A partial unique index keeps exactly one admin, even if two setups race.
