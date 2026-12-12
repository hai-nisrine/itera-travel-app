# Itera

Itera is a platform for accessible group trips in Morocco. Travel agencies describe a trip in plain words, and the Itera agent turns it into a complete listing, asking only about what is missing. Travelers tick their accessibility needs once, and they only ever see trips that support those needs, ranked by an AI that explains why each trip fits them.

**Team:** Nisrine Haida, Adam Lahhane, Shahd Islam, Adam Akhaddar

**Stack:** React and Vite for the frontend, Node.js and Express for the backend, PostgreSQL for the database, OpenAI for the AI, Docker Compose for local development. In production, the frontend is on Vercel, the backend on Render and the database on Neon.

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
```

To use the real AI, set `LLM_PROVIDER` and `LLM_PROVIDER_MATCHING` to `openai` and fill in `OPENAI_API_KEY`. The organizer agent uses `LLM_PROVIDER`, and traveler matching uses `LLM_PROVIDER_MATCHING`.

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

They all run in the pipeline, in the "Test Backend" job.

### The eval (5 runs)

The eval checks the traveler suggestion agent, the AI that picks and explains the trips a traveler sees on Home. The criterion comes from our "Evals for Agent Stories" sheet: **every recommendation comes with an explanation that addresses each need and preference the traveler entered, and shows how the trip meets it.**

We use our typical test case: a wheelchair user who wants 3 nights in Marrakech, with a budget of up to 3,000 MAD, and who likes cultural trips. The code filter has already kept only trips that are wheelchair accessible and within budget, so the agent's job is to pick the best ones and explain them. A run passes when the AI answers and every reason it writes mentions both the wheelchair access and what the trip offers for the interest in culture. We run the same case 5 times with the real AI and count how many runs pass.

Run it locally (needs `LLM_PROVIDER_MATCHING=openai`, `OPENAI_API_KEY` and `OPENAI_MODEL` in `.env`):

```bash
cd backend
npm run eval:5
```

Or from GitHub: Actions tab, "Agent eval (5 runs)", Run workflow. The result shows up on the run page.

## 3. How the pipeline works

The pipeline is in `.github/workflows/ci.yml` and runs on GitHub Actions.

On every push and every pull request, it builds the frontend, runs the backend tests against a fresh PostgreSQL database, and runs the agent tests. The AI runs in mock mode there, so the tests don't need a key and always give the same answer.

After a merge into `main`, and only if every job is green, the deploy job runs. It applies any new database migrations to Neon first, then triggers the Render deploy hook for the backend and the Vercel deploy hook for the frontend. Neither platform deploys on its own, so a build with failing tests never goes live.

All secrets (API keys, the Neon URL, the deploy hooks) live in GitHub's repository secrets and in each platform's settings. None of them are in the code.

## 4. Monitoring

We watch two KPIs on our Grafana Cloud dashboard: [Itera monitoring board](https://dreamynewt300.grafana.net/public-dashboards/9e2aa63cabcb47a985c4014c45a96e86)

| KPI | What it measures | Number that would worry us |
|---|---|---|
| API uptime (technical) | Share of the health checks on the live backend that succeeded in the last 24 hours. A check runs every minute from Frankfurt and London. | Below 99% |
| Match acceptance rate (agent) | Out of the travelers shown the matching agent's top picks in the last 30 days, the share who reserved one of them | Below 20% |

**How to read the board**

- **API uptime** is a status bar for each probe location. It stays green while the backend answers, and any outage shows up as a red block at the time it happened. If 2 or more checks fail within 5 minutes, Grafana emails the whole team.
- **Match acceptance rate** is a gauge. The needle shows the current rate; the red zone below 20% is where we'd start worrying that the agent isn't picking trips people actually want.

**Where the data comes from**

The uptime checks come from Grafana Synthetic Monitoring. For the match acceptance rate, the backend saves which trips the agent showed each traveler (the `match_logs` table), and Grafana compares those picks with the reservations through a read-only database user. Only picks made by the AI count; if the AI fails and the app falls back to its rule-based ranking, those visits are left out.

UptimeRobot also pings the API and the frontend every 5 minutes, which keeps the free Render server awake so the app loads quickly.
