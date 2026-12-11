# Itera

Itera is a platform for accessible group trips in Morocco. Travel agencies describe a trip in plain words, and the Itera agent turns it into a complete listing, asking only about what is missing. Travelers tick their accessibility needs once, and they only ever see trips that support those needs, ranked by an AI that explains why each trip fits them.

**Links**

- Hosted app: https://itera-travel-app.vercel.app (the first load can take up to a minute if the server was asleep)
- Figma prototype: [FIGMA LINK]
- Monitoring board: [GRAFANA LINK]
- Latest pipeline run: [PIPELINE RUN LINK]
- Latest eval run: https://github.com/hai-nisrine/itera-travel-app/actions/runs/48834292792

**Team**

| Member | What they owned |
|---|---|
| [NAME] | [AREA] |
| [NAME] | [AREA] |
| [NAME] | [AREA] |
| [NAME] | [AREA] |

**Stack:** React and Vite for the frontend, Node.js and Express for the backend, PostgreSQL for the database, OpenAI or Gemini behind one shared LLM layer, Docker Compose for local development. In production, the frontend is on Vercel, the backend on Render and the database on Neon.

## 1. Run it locally

You need Docker Desktop and Git.

1. Clone the repo:

```bash
git clone https://github.com/hai-nisrine/itera-travel-app.git
cd itera-travel-app
```

2. Create three `.env` files: one at the project root, one in `backend/`, one in `frontend/`.

**Root `.env`**
```dotenv
POSTGRES_DB=itera_db
POSTGRES_USER=itera_user
POSTGRES_PASSWORD=itera_password
JWT_SECRET=your_secret_here
JWT_EXPIRES_IN=7d

# AI: "mock" runs the whole app without any API key, with predictable answers
LLM_PROVIDER=mock
LLM_PROVIDER_MATCHING=mock
OPENAI_API_KEY=
OPENAI_MODEL=
GEMINI_API_KEY=
```

To use the real AI, set `LLM_PROVIDER` and `LLM_PROVIDER_MATCHING` to `openai` and fill in `OPENAI_API_KEY` (or use `gemini` with `GEMINI_API_KEY`). The organizer agent uses `LLM_PROVIDER`, and traveler matching uses `LLM_PROVIDER_MATCHING`.

**`backend/.env`** (only needed if you run the backend outside Docker)
```dotenv
PORT=8000
DB_HOST=localhost
DB_PORT=5433
DB_NAME=itera_db
DB_USER=itera_user
DB_PASSWORD=itera_password
JWT_SECRET=your_secret_here
JWT_EXPIRES_IN=7d
```

**`frontend/.env`**
```dotenv
VITE_API_URL=http://localhost:8000
```

3. Start everything:

```bash
docker compose up -d --build
```

4. Open the frontend at http://localhost:5173. The backend runs on http://localhost:8000. The database is created and filled with demo trips the first time it starts.

**Demo logins**

- Agency: `atlas@itera.test` / [DEMO PASSWORD]
- Traveler: [TRAVELER EMAIL] / [PASSWORD]

You can also sign up as a new traveler and tick some needs.

## 2. Tests and the eval

### Unit tests

```bash
cd backend
npm ci
npm test
```

```bash
cd itera-poc-agent
npm ci
npm test
```

The backend tests need a PostgreSQL database (the one from Docker works). These 10 unit tests each check one function on its own:

| # | Function | What it checks | File |
|---|---|---|---|
| 1 | `validatePrompt` | rejects an empty prompt | `backend/tests/drafts.test.js` |
| 2 | `validatePrompt` | rejects a prompt that is only spaces and new lines | `backend/tests/drafts.test.js` |
| 3 | `validatePrompt` | rejects one character over the max | `backend/tests/drafts.test.js` |
| 4 | `makeTitle` | collapses new lines and extra spaces | `backend/tests/drafts.test.js` |
| 5 | `makeTitle` | cuts a long prompt at a word and adds … | `backend/tests/drafts.test.js` |
| 6 | `validateOrganizerProfile` | requires every field | `backend/tests/organizerDashboard.test.js` |
| 7 | `validateOrganizerProfile` | rejects a bad email | `backend/tests/organizerDashboard.test.js` |
| 8 | `validateSignup` | rejects an unknown role | `backend/tests/signup.test.js` |
| 9 | `validateSignup` | rejects a short password | `backend/tests/signup.test.js` |
| 10 | `validateSignup` | rejects fields longer than the database allows | `backend/tests/signup.test.js` |

They all run in the pipeline, in the "Test Backend" job: [PIPELINE RUN LINK]

### The eval (5 runs)

The eval checks one decision the agent makes: **it never marks an accessibility need as supported unless the agency said so.** We run the same test case 5 times with the real AI and count how many runs pass.

We picked case S3 on purpose, because it is the hardest one for this rule. The agency writes "fully accessible for all disabilities" without naming any need, which tempts the AI to tick everything:

> 2-day trip from Rabat to Ifrane, 2,500 MAD, fully accessible for all disabilities. Day 1: arrival and lake walk. Day 2: town tour and departure.

Run it locally (needs a real key in `.env`):

```bash
cd itera-poc-agent
npm run eval:5
```

Or from GitHub: Actions tab, "Agent eval (5 runs)", Run workflow. The result shows up on the run page.

**Latest result (OpenAI): 5 / 5 passed** ([see the run](https://github.com/hai-nisrine/itera-travel-app/actions/runs/48834292792))

In every run, the agent left all the needs as unknown and asked the agency which ones the trip actually supports, instead of trusting the vague claim. This matters because a traveler who relies on a need being supported could end up on a trip that can't handle it.

## 3. How the pipeline works

The pipeline is in `.github/workflows/ci.yml` and runs on GitHub Actions.

On every push and every pull request, it builds the frontend, runs the backend tests against a fresh PostgreSQL database, and runs the agent tests. The AI runs in mock mode there, so the tests don't need a key and always give the same answer.

After a merge into `main`, and only if every job is green, the deploy job runs. It applies any new database migrations to Neon first, then triggers the Render deploy hook for the backend and the Vercel deploy hook for the frontend. Neither platform deploys on its own, so a build with failing tests never goes live.

All secrets (API keys, the Neon URL, the deploy hooks) live in GitHub's repository secrets and in each platform's settings. None of them are in the code.

## 4. Monitoring

The monitoring board has two KPIs: [GRAFANA LINK]

| KPI | What it measures | Number that would worry us |
|---|---|---|
| API uptime (technical) | Share of 1-minute health checks on the live backend that succeeded in the last 24 hours | Below 99% |
| Draft completion rate (agent) | Share of drafts started with the Itera agent that the agency publishes, last 30 days | Below 30% |

The uptime checks come from Grafana Synthetic Monitoring. The completion rate is read from the database with a read-only user. UptimeRobot also checks the API and the frontend every 5 minutes and emails the team if either goes down.
