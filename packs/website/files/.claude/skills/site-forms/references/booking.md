# Booking

Ask what they use today and what must happen after someone books.

| ★ | When |
|---|---|
| **Cal.com** | Almost always: free for one person, their calendar stays theirs, has an API, can be styled and embedded |
| **Google's booking page** | They live in Google Calendar and want nothing new. A link or an embed, few options |
| **Google Calendar API, our own form** | The design needs its own booking form and the rules are simple. We then own double bookings, time zones and reminders |

## Cal.com

- **Setup by the agent** through the official MCP server `https://mcp.cal.com/mcp` (the owner signs in) or the API with a key: event types, length, buffer, notice, the questions, in every language. <!-- verified: https://cal.com/docs/mcp-server, 2026-12-22 --> The owner connects their calendar and approves the times.
- **On the page:** a button to `/contact#book`, and the embed loaded only when the visitor gets there or presses it. A plain link to the booking page next to it, for when the embed doesn't load and for agents.
- The page's language and brand color are passed to it.
- **Save it too:** a webhook on `BOOKING_CREATED`, `BOOKING_CANCELLED` and `BOOKING_RESCHEDULED` writes the booking to our database. Check its signature before trusting it.
- After booking: what happens next, on our page or theirs, and one `book_appointment` event without personal data.

## Testing without filling a real calendar

- **Staging has its own event type** ("Test, please ignore"), hidden from the public page, with email notices off where possible. Tests use only that one.
- The test books at a far date, checks that it arrived, and **cancels it in the same test, also when the test fails**. Through the API: `POST /v2/bookings`, then `POST /v2/bookings/{uid}/cancel` with a `cancellationReason`; both need the `cal-api-version` header. <!-- verified: https://cal.com/docs/api-reference/v2/bookings/cancel-a-booking, 2026-12-22 -->
- Behind a switch, not in every run (AGENTS.md § 3).
- **Production:** one real booking at launch, with the owner watching, cancelled right after by the agent. Check the calendar is empty again and say so.
