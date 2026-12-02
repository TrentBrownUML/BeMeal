# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

A small group — friends and classmates who eat apart and want a shared sense of the
day, plus a public shelf of plates worth seeing. They use BeMeal on a phone, usually
at the meal itself, with one hand and a few seconds to spare: snap the plate, add an
optional caption, return to what they were doing. Their job is both to record their
own meals and to see what their circle — and, optionally, the rest of the table — is
eating today.

## Product Purpose

BeMeal turns eating alone into a shared daily table. Each person photographs their
meal, and posting your own plate unlocks the group's feed for that day. Success is
the ritual holding: people post most days and check the table without being
prompted, because the reward is seeing everyone else.

## Positioning

Access is reciprocal rather than purely algorithmic. You cannot browse either the
friends' table or the public shelf until you have contributed a plate today. The
payoff is still the group's day; the public shelf is a ranked window on the same day,
not an infinite stranger feed. A conventional social feed cannot copy this without
losing the reach incentives it depends on.

## Operating Context

- Mobile-first, installed to the home screen as a PWA and launched like an app.
- Meals are partitioned into breakfast, lunch, and dinner slots.
- "Today" is resolved in `America/New_York`, not the device's timezone.
- Photos are taken in the moment, at the table, on a phone camera.
- The product runs on AWS in `us-east-1` with CloudFront in front of the SPA; meal
  and avatar images are private in S3 and served through short-lived signed URLs.
  It deploys through CDK.

## Capabilities and Constraints

Confirmed, implemented capabilities:

- Email/password accounts through Amazon Cognito.
- Direct-to-S3 photo upload via presigned URLs. Images are private; the API returns
  short-lived signed GET URLs only after a visibility check.
- Automatic image analysis through Bedrock, returning a dish name, cuisine, a
  breakfast/lunch/dinner guess, an optional calorie estimate, up to eight
  lowercase tags, a practical suggestion, and a confidence score. The analysis is
  strictly non-medical: it must not invent dietary or health claims.
- Both feeds are gated server-side. Reading Friends or Popular before posting
  returns `feed_locked`; posting the first meal writes the day marker that opens
  them.
- One meal per slot per day is enforced server-side (`slot_taken`).
- Captions are limited to 280 characters.
- Positive-only likes: one like per person per plate, enforced by a conditional
  write, with a count kept on the meal. There is no dislike or downvote path.
- Profiles: display name, unique handle, bio, avatar, and plate/follower/following
  counts. Accounts are public by default and can be private.
- Per-plate audience: everyone or friends-only. Private accounts are forced to
  friends-only.
- Plate detail: tapping a plate in any profile grid opens the full photo, caption,
  analysis, likes, and author. Your own plates can be edited (caption, audience) or
  deleted from the detail view; your profile grid also has a compact list view.
- Follow graph with requests for private accounts; "friends" means accepted follows.
  Follower and following lists are reachable from the profile stats and link through
  to each person's profile.
- Two feeds: Friends (today's plates from accepted follows plus your own) and
  Popular (today's public plates ranked by likes). Both newest-first where order is
  chronological.
- Block and report endpoints; blocking hides both directions and removes follow
  edges.

Explicitly undecided / open:

- Whether "one plate per slot per day" is a permanent product rule or simply the
  current shape. The user confirmed only the unlock-on-post gate and home-screen
  PWA use as firm commitments.
- Popular is a day-scoped ranking by likes. Whether to extend it to a rolling
  window, add recency decay, or surface it outside the post-to-unlock gate is open.
- Preferred cuisines: cuisine is already returned by analysis and stored with each
  meal, but the feed does not display it. The intended future direction is to use
  it to learn or let people set preferred cuisines; no design or storage for
  per-user preferences exists yet.
- Saved recipes: a `SavedRecipe` entity exists in the backend with no UI. Status is
  undecided; a possible future direction is requesting or saving recipes rather
  than a plain bookmark.
- No decision has been recorded on public signup, monetization, or moderation
  policy. Block and report exist; review tooling does not.

## Brand Commitments

- Name: **BeMeal**, set in the app as the lowercase wordmark `bemeal.`.
- The shipped voice is warm and hospitable, built on table language: "Pull up a
  chair.", "Sign in to see what's on the table today.", "The kitchen isn't connected
  yet.", and meals authored by unknown people read as "Table guest". This is the
  voice actually in use; the user has not separately ratified it as immutable.

## Evidence on Hand

- A complete, working implementation: auth, upload, Bedrock analysis, gated feed,
  profile, install prompt, and a deployed CDK stack.
- No testimonials, user counts, press, pricing, or retention data exist. Future work
  must not invent them.

## Product Principles

1. **Contribution is the price of admission.** The gate is the product; never
   soften it into a teaser or a paywall-style preview. It applies to both the
   friends' table and the public shelf.
2. **The group's day is the content.** Keep the Friends feed to the people at your
   table and the meals they actually ate today. Popular is the same day, ranked,
   not an endless archive.
3. **Low effort beats high fidelity.** A plate must be postable in seconds, on a
   phone, without a caption or a review step.
4. **The table has manners.** Copy stays hospitable, and analysis stays factual —
   no health claims and no health or diet scoring. Social signals are positive-only:
   likes or upvotes are allowed so good plates can rise; there are no downvotes or
   dislikes. The Friends feed stays chronological; Popular ranks the day's public
   plates by count.
5. **Earn the home screen.** Behave like an installed app: fast, full-screen, safe
   with the notch and home indicator, and honest about install state.

## Accessibility & Inclusion

No product-specific standard has been established. The implementation already
respects reduced-motion preferences, keeps visible focus rings, and sets 16px form
text to prevent iOS zoom; future work should keep those behaviors.
