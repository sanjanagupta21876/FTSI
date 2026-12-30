# FTSI OS demo guide

Demo Mode uses fictional schools and people. Changes are saved only in the browser you use. It never connects to Supabase and never sends email.

## Start

Needs Node.js 20.9 or later.

```bash
npm install
npm run demo
```

Open http://localhost:3000/demo. If port 3000 is busy, choose another port:

- Windows PowerShell: `$env:PORT=3005; npm run demo`
- Mac or Linux: `PORT=3005 npm run demo`

## Accounts

No passwords. Choose an account on the sign-in page or in the top bar.

| Role | Person | Workspace |
| --- | --- | --- |
| Platform Administrator | Ananya Kulkarni | Merapath |
| Programme Director | Rajeshwari Nair | Merapath |
| Programme Operations | Vikram Deshmukh | Merapath |
| FTSI Mentor | Dr. Meera Iyer | Horizon, Northstar, Lakeside |
| Principal | Sunita Rao | Horizon Public School |
| FTSI Coordinator | Arjun Malhotra | Horizon Public School |
| Pillar Lead | Kavita Menon | Horizon Public School |
| Teacher | Nikhil Verma | Horizon Public School |

The other sample schools have accounts for these roles too.

## Journey

The 13-step tour is at `/demo`. To show one piece of work from start to finish (click **Reset** first):

1. Teacher Nikhil Verma: **Activities**, then **Create activity**. Submit it.
2. Principal Sunita Rao: **Approvals**, then approve it.
3. Teacher Nikhil Verma: on **Home**, open **Cyber Capsule 2 (Grade 11)** and submit its report.
4. Mentor Dr. Meera Iyer: **Review queue**, then accept the report.
5. Coordinator Arjun Malhotra: **Scorecards**, then open Q3. Cyber-safety awareness is now 100%. Prepare the scorecard.
6. Principal and mentor each sign it. Programme Director Rajeshwari Nair releases it.

To show a new school joining:

1. Open `/` and choose **Register your school**. Fill in the four steps and send it. Note the reference number.
2. Operations Vikram Deshmukh: **Registrations**, then open the school. Mark it contacted and approve it.
3. The school is now in **Schools** as onboarding.

The sample Lakeside registration shows the warning for a school that may already exist.

The demo date is fixed at 28 December 2026 so due dates always match the sample data. A new activity planned for a later date cannot be reported in the demo.

## Limits

- The same screens work with a live database. Demo Mode keeps everything in this browser and never saves to it.
- Demo Mode shows one school year, so the next year cannot be started in it.
- Invitation acceptance is simulated and labelled as such. A school in onboarding shows its Coordinator the "Set up your school" page.
- The pillar percentage weights (activities 40, evidence 30, targets 30) are a proposal for Merapath to confirm.
