# Deploying to Hostinger Cloud Startup

Cloud Startup supports Node.js apps (up to 10), with Express explicitly on the supported list, deployment straight from GitHub, and MySQL included. That is exactly what this app needs.

**Read the two traps first.** They are the only things here that can lose your data.

---

## Trap 1 — the app directory is rebuilt on every deploy

Hostinger puts your build output in `/home/USER/domains/DOMAIN/nodejs` and regenerates it each time you deploy. Anything the app wrote into its own folder is gone.

This affects two things:

| What | Consequence if ignored | Fix |
|---|---|---|
| The database | Every lead, ticket and content edit lost on the next `git push` | Use MySQL, not SQLite (steps below) |
| Uploaded images | The whole media library disappears | Point `UPLOAD_DIR` outside the app directory (step 5) |

The app defends itself here: if `UPLOAD_DIR` is inside the app folder it prints a warning on boot and shows a red banner on the admin Media page. If you see that banner, stop and fix it before uploading anything.

## Trap 2 — `SESSION_SECRET`

Without it, a random secret is generated at boot, so every restart signs everyone out. Set it once (step 4).

---

## 1. Create the MySQL database

hPanel → **Databases → Management**. Create a database and a user, and note all four values:

```
Database name:  uXXXXXXX_spectrum
Username:       uXXXXXXX_spectrum
Password:       (the one you set)
Host:           localhost
```

`localhost` is correct — the app and MySQL run on the same machine, so no remote access is needed and none should be enabled.

## 2. Deploy from GitHub

hPanel → **Websites → Add Website → Node.js Apps → Import Git Repository**.

Authorise GitHub, pick `sshukla87384-source/spectruminfinite`, then set:

| Setting | Value |
|---|---|
| Framework | **Express.js** (or "Other" if not auto-detected) |
| Node version | **22.x** or **24.x** |
| Entry file | `server.js` |
| Build command | `npm ci --omit=dev` |
| Output directory | *leave empty* — this app has no build step |

> If your domain already has a website on it, remove that website first (download a backup). Hostinger can only attach a Node.js app to a fresh website entry.

## 3. Environment variables

hPanel → your Node.js site → **Environment Variables**. Add:

```
NODE_ENV=production
DB_DRIVER=mysql
DB_HOST=localhost
DB_PORT=3306
DB_NAME=uXXXXXXX_spectrum
DB_USER=uXXXXXXX_spectrum
DB_PASSWORD=your-database-password
SESSION_SECRET=paste-64-random-hex-characters-here
UPLOAD_DIR=/home/USER/domains/DOMAIN/public_html/uploads
```

Generate the session secret locally:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Replace `USER` and `DOMAIN` with your real values — you can see the exact path in hPanel's File Manager.

## 4. Create the uploads directory

File Manager → navigate to `public_html` → create a folder called `uploads`.

This location is deliberate: it sits outside the rebuilt app directory, **and** LiteSpeed serves files from it directly without going through Node, so your images load faster than if the app served them.

## 5. Deploy, then verify MySQL

Hit **Deploy**. When it finishes, confirm the database path actually works before trusting it with real leads. Over SSH:

```bash
cd ~/domains/DOMAIN/nodejs
DB_DRIVER=mysql DB_HOST=localhost DB_NAME=uXXXXXXX_spectrum \
DB_USER=uXXXXXXX_spectrum DB_PASSWORD=your-password \
  node scripts/verify-mysql.js
```

This runs ~78 checks across every table, query, aggregate and transaction the app uses, then deletes everything it created. You want:

```
78 checks passed, 0 failed
Every table, query, aggregate and transaction works on your MySQL server.
```

**Why this step exists:** the automated test suite runs against SQLite, because no MySQL server was available in the environment this was built in. Every query is written in a subset valid on both engines and `npm run test:db` enforces that, but "should work" is not "verified". This script is what turns it into verified. If it fails, do not go live — send me the output.

`npm` cannot be run over SSH on Cloud Startup, but `node` can, which is why this is a plain node script with no dependencies of its own.

## 6. First sign-in

Visit `https://yourdomain.com/admin`. The database seeds itself on first run with four accounts:

| Email | Password | Role |
|---|---|---|
| `admin@spectruminfinite.com` | `ChangeMe!admin1` | admin |
| `editor@spectruminfinite.com` | `ChangeMe!editor1` | editor |
| `sales@spectruminfinite.com` | `ChangeMe!sales1` | sales |
| `design@spectruminfinite.com` | `ChangeMe!design1` | designer |

**Do this immediately, in this order:**

1. Sign in as admin.
2. **Team** → create your real accounts with real passwords.
3. Sign in as your own new admin account.
4. **Team** → deactivate all four seeded accounts.

The app will not let you deactivate or demote the last remaining admin, so you cannot lock yourself out by following those steps.

## 7. Point the domain and enable SSL

hPanel → **SSL** → issue the free certificate for the domain. `NODE_ENV=production` marks session cookies `secure`, so **sign-in will not work over plain HTTP** — this is deliberate, but it means SSL must be live before you can log in.

---

## After deploying

- **`/healthz`** returns `{"ok":true,"db":"mysql"}`. If `db` says `sqlite`, your `DB_*` variables did not apply — check for typos and redeploy.
- **Redeploys** happen automatically on every push to `main`. Content, leads and uploads are unaffected because they live in MySQL and `public_html/uploads`.
- **Restart** without redeploying: the site dashboard has a Restart button for server-side apps.
- **Backups:** hPanel backs up MySQL. That covers all content and CRM data. It does *not* necessarily cover `public_html/uploads` — check your backup scope, or keep original artwork elsewhere too.
- **Vulnerability scanning** runs automatically on deploy and can open a PR against the repo with dependency fixes. Review and merge those normally.

## Sanity checklist

- [ ] `/healthz` reports `"db":"mysql"`
- [ ] `verify-mysql.js` passed with 0 failures
- [ ] No red upload banner on `/admin/media`
- [ ] All four seeded accounts deactivated, your own admin works
- [ ] SSL active; `http://` redirects to `https://`
- [ ] Submitted the contact form and the lead appeared in `/crm/leads`
- [ ] Uploaded an image, redeployed, image still there
- [ ] Edited a page in `/admin`, change visible on the public site
- [ ] `robots.txt` disallows `/admin` and `/crm`
- [ ] Checked the homepage on a real phone

## If something breaks

**502 or blank page** — check the deployment log in hPanel, then the runtime log. Usually a missing environment variable.

**403 after redeploy** — the auto-generated `.htaccess` in `public_html` routes traffic to the `nodejs` directory. Redeploying regenerates it.

**"database unreachable" from `/healthz`** — wrong `DB_*` values, or the database user lacks permissions. Confirm the credentials in phpMyAdmin first.

**Signed out constantly** — `SESSION_SECRET` is missing.

**Images 404 after a deploy** — `UPLOAD_DIR` was inside the app directory. Fix the variable; the files are already gone, so re-upload them.

---

## Moving off SQLite if you already ran it locally

Local development uses SQLite by default. If you entered real content locally and want it on the server, do not try to copy the file — export and re-enter, or simply redo the edits in the deployed admin panel. The seed data is identical on both, so the only difference is your own edits.

Sources: [Hostinger — Node.js Web Apps](https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/) · [Hostinger — Cron Jobs](https://docs.hostinger.com/websites/cron-jobs)
