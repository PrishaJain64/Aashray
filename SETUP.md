# Aashray – setup and run guide

The site (pages + API) is one FastAPI app. You need **Python 3.10 or newer**.
Node.js is not needed.

| Page | Address |
|------|---------|
| Home | http://localhost:8000/ |
| Repair guide | http://localhost:8000/app |
| Login / Register | http://localhost:8000/login |
| API docs | http://localhost:8000/docs |

## 1. Install

```bash
cd claude_aashray/backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env               # Windows: copy .env.example .env
```

Then fill in `backend/.env` using the keys below. **Never share or commit
`.env`.** After editing `.env`, restart the server.

## 2. Keys

### 2.1 Gemini and Groq (the AI repair analysis)
- Gemini: https://aistudio.google.com/app/apikey -> *Create API key* ->
  `GEMINI_API_KEY`
- Groq: https://console.groq.com/keys -> *Create API key* -> `GROQ_API_KEY`

### 2.2 Login secret
Used to sign the login cookie. Generate and paste it into `JWT_SECRET`:

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

### 2.3 Accounts database: Amazon DynamoDB (free)
Users (email, name, password hash) are stored in one DynamoDB table. DynamoDB's
**Always Free** allowance is 25 GB of storage plus 25 provisioned read and 25
provisioned write capacity units per Region, and it does not expire. It only
covers **provisioned** tables: on-demand tables get no free allowance.

1. Create an account at https://aws.amazon.com/free and read the plan terms
   shown at signup.
2. **Billing -> Budgets:** create a monthly cost budget of 1 USD with an email
   alert, so a surprise charge reaches you early.
3. In the console, choose the Region **Asia Pacific (Mumbai) ap-south-1**
   (top right). Use the same value for `AWS_REGION`.
4. **DynamoDB -> Tables -> Create table**
   - Table name: `aashray_users`
   - Partition key: `email` (String). No sort key.
   - Table settings: **Customize settings** (not "Default settings")
   - Table class: DynamoDB Standard
   - Capacity mode: **Provisioned**, read 5, write 5
   - Auto scaling: **Off** (read and write)
   - Leave secondary indexes off. Do not enable backups or point-in-time
     recovery (they are billed).

   (Alternative: `python -m scripts.create_users_table` from `backend/`
   creates the same table, but needs an AWS user that may `CreateTable` and
   `DescribeTable`.)
5. **IAM -> Policies -> Create policy -> JSON** (replace `123456789012` with
   your 12-digit AWS account id, shown in the top-right menu):

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [{
       "Effect": "Allow",
       "Action": ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:UpdateItem"],
       "Resource": "arn:aws:dynamodb:ap-south-1:123456789012:table/aashray_users"
     }]
   }
   ```
6. **IAM -> Users -> Create user** `aashray-app` -> attach that policy ->
   open the user -> *Security credentials* -> **Create access key**
   (use case: "Application running outside AWS"). Copy both values into
   `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`.

To stay free: keep the table Provisioned, keep the total across all tables in
the Region at 25 + 25 units (this one uses 5 + 5), and add no indexes,
backups or auto scaling. If the access key ever leaks, deactivate it in IAM
and create a new one.

### 2.4 "Continue with Google" (optional)
Without `GOOGLE_CLIENT_ID` the Google button is simply hidden and email login
still works.

1. https://console.cloud.google.com -> create or choose a project.
2. **APIs & Services -> OAuth consent screen** (Google Auth Platform ->
   Branding): app name `Aashray`, your support email, user type **External**,
   save. While the app is in *Testing*, add your own Google address under
   **Test users**; publish the app when you go live.
3. **Credentials -> Create credentials -> OAuth client ID -> Web application**
   - **Authorized JavaScript origins:** add `http://localhost:8000` **and**
     `http://127.0.0.1:8000` (they count as different origins), plus your real
     `https://your-domain` when you deploy.
   - No redirect URI and no client secret are needed.
4. Copy the **Client ID** (ends in `.apps.googleusercontent.com`) into
   `GOOGLE_CLIENT_ID`.
5. Open the site with one of the origins you listed.

### 2.5 Password reset emails (optional)
"Forgot password?" emails a one-time link that works for 30 minutes. Any SMTP
server works; a Gmail address is free:

1. Google Account -> Security -> turn on **2-Step Verification**.
2. Google Account -> Security -> **App passwords** -> create one named
   `Aashray` (16 characters).
3. In `.env`:
   ```
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=youraddress@gmail.com
   SMTP_PASSWORD=the-16-character-app-password
   MAIL_FROM=youraddress@gmail.com
   APP_BASE_URL=http://localhost:8000
   ```
   `APP_BASE_URL` must be the address people use to open the site; the link in
   the email starts with it.

Without `SMTP_HOST` no email is sent. The reset link is printed in the
terminal running the server instead, which is handy while developing.

## 3. Run

```bash
cd claude_aashray/backend
uvicorn app.main:app --reload
```

Open http://localhost:8000. Stop with Ctrl+C.

## 4. Tests (optional)

```bash
pip install pytest httpx
pytest
```
They use fakes for AWS, Google and email, so no keys are needed.

## 5. Troubleshooting

| Symptom | Likely cause |
|---------|--------------|
| "Accounts are not available right now" | Look at the terminal for the reason: `JWT_SECRET` empty; wrong `AWS_REGION` or `DYNAMODB_USERS_TABLE`; access key not set; or the IAM policy lacks `GetItem`/`PutItem`/`UpdateItem` on the table. |
| No Google button | `GOOGLE_CLIENT_ID` empty, the address in the browser is not one of the authorized origins, or the Google script is blocked (offline / ad blocker). |
| Google says "Access blocked" | The consent screen is in Testing and your address is not a test user. |
| Reset email never arrives | `SMTP_*` not set (check the terminal for the link), wrong app password, or the message is in spam. |
| Logged out after restarting | `JWT_SECRET` changed. Keep the same value. |
| Cookie not kept when the pages are served from another dev server | Use the same address for the pages and the API, or add the dev server to `CORS_ORIGINS` and set `window.AASHRAY_API_BASE`. |

## 6. Before going live
- Serve over **https** (the login cookie is then automatically `Secure`).
- Set `APP_BASE_URL` to your https address and add it to the Google client's
  authorized origins.
- Failed-login limits (5 per account and address, 30 per address, 15 minutes)
  are kept in server memory, so each server process counts separately.
- Accounts are identified by email; Google sign-in only accepts addresses that
  Google has verified.