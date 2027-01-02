# The daily job

One request a day keeps the records current. It runs at **07:00 India time**, which is **01:30 UTC**.

What it does, in this order:

1. Moves approved activities to "Report due" on their planned day.
2. Ends school roles and mentor assignments whose end date has passed.
3. Adds the repeating tasks that start in the next two weeks.
4. Writes reminders in the app: report due tomorrow, report overdue, action or recovery plan past its date, check-in due, visit due, orientation session today or tomorrow, MOU waiting more than three days for the Principal, MOU ending in 60 or 30 days.
5. Sends one summary email to each person who has "daily email" on in their profile. The email has item names and links only.

It is safe to run twice. Each reminder has its own key, and a person gets at most one summary a day. If an email fails, the next run sends it.

## Schedule it

Set these on the server first: `CRON_JOB_SECRET` (a long random value), `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL`, and for email `EMAIL_PROVIDER=resend`, `EMAIL_API_KEY`, `EMAIL_FROM`.

**On Vercel.** `vercel.json` already has the schedule. Vercel signs its request with a variable named `CRON_SECRET`, so set `CRON_SECRET` to the same value as `CRON_JOB_SECRET`. Some Vercel plans start the job at any minute within the hour.

**Anywhere else.** Let any scheduler send this once a day at 01:30 UTC:

```bash
curl -fsS -X POST "https://YOUR-APP/api/jobs/daily" -H "x-cron-secret: $CRON_JOB_SECRET"
```

## Check it

A good run answers `{"ok": true, ...}` with counts. `"email": "not set up"` means no email service is configured, and nothing was lost: the items stay in the app. Status 401 means the secret is wrong. Status 500 means one or more schools did not finish. The server log has a reference for each problem.
