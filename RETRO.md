# RETRO

A six-day build, written at the end of it rather than reconstructed afterwards.
What went well, what did not, and the parts I would not claim.

## What worked

The split between a model and code. One model call turns a paragraph of English
into structured workload lines; everything after that is arithmetic in files I
can read and a test can pin. That is why the calculator still works with no keys
configured at all: the model is an input convenience, not a dependency of the
answer.

Writing the pieces in order, in public, with the log written the same day. The
build log is the most honest artefact here: it records the two occasions I broke
the tree with the GitHub web editor, the day a deploy fired late, and the evening
the app had to be taught to say "this is switched off" instead of failing.

Tests on the pure functions, not on the UI. 72 of them, and the ones that matter
most are the suspicious ones around model output: unknown model ids rejected,
absurd numbers clamped, `inferred` filtered to known fields.

## What did not work

The three customer conversations. The brief asks for real ones, with initials,
consent, direct quotes and rough LLM spend. I did not get them, and I am not
going to write them from imagination. `CUSTOMER_CONVERSATIONS.md` says so
plainly. That is the biggest gap between this submission and the brief.

The first deploy attempt hid behind Vercel SSO on the deployment URL, which made
a working site look broken to anyone opening it in incognito. Fixed by using the
production alias.

Environment variables on this project do not apply on "Redeploy"; they need a
new commit. That cost an hour of confusion before it was written down.

## The email leg, in plain words

Saving a report creates a public link and emails it. The email is sent through
the Gmail API, from Charan's own Gmail address, using an OAuth client on his
Google Cloud project with a single scope: send mail. Nothing else on the account
is readable.

Two limits are real and are not dressed up. First, mail arrives from a personal
Gmail address rather than a Meterline domain, because no domain is owned here.
Second, the OAuth app is External and still in Testing, so the consent screen is
unverified and the 100-user cap applies; Google would require verification for a
product. The refresh token lives in Vercel's environment, never in this repo.

Third, and the one most likely to be noticed: Google expires refresh tokens for
Testing-mode apps after seven days. This token was issued on 22 December 2026, so
it is expected to die around 29 December 2026. Rather than publish an unverified
app to get around it, the send path was taught to fail honestly: if the token is
expired or rejected, the page says the email could not be sent and leaves the
working link on screen. A reviewer after the 29th sees that sentence, not a
broken button, and not a lie.

## AI assistance

This was built with an AI coding assistant (Claude, through Instinct) doing much
of the typing: the schema, the routes, the report renderer, the tests, and the
words in these documents, working from my instructions and reviewing each piece
as it landed. The judgement calls were mine: what to claim, what to leave
unclaimed, refusing to invent customer conversations, and deciding that an
honest "switched off in this build" beats a button that fails.

The brief says a one-shot generated codebase is disfavoured. This is not that:
it was built in small pieces over six days, each one run and read before the
next, with the log showing the order and the mistakes.
