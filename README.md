# Wherami

Wherami is a small browser game where players guess which city is shown in a random photo. Each game has 20 rounds, one point is awarded for each correct answer, and the best scores are stored in a persistent leaderboard.

The app is intentionally lightweight: a static frontend, a small Node.js HTTP server, and a JSON file used for leaderboard storage.

## Features

- 20-round city guessing game
- 500 bundled photos across Boston, London, Montreal, Paris, and Quebec
- Randomized local photo deck stored in the browser
- Persistent top-10 leaderboard
- No external runtime dependencies
- Docker and Docker Compose support

## Project Structure

```text
.
├── app.js                         # Browser game logic
├── data/leaderboard.json          # Persistent leaderboard data
├── docker-compose.yml             # Local container setup
├── Dockerfile                     # Production container image
├── index.html                     # Game markup
├── nginx.whereami.alexeber.fr.conf # Example reverse-proxy config
├── package.json                   # Node start script
├── photos/                        # City photo dataset
├── server.js                      # Static server and leaderboard API
└── styles.css                     # Game styling
```

## Requirements

- Node.js 24 if you want to match the Docker image
- npm
- Docker and Docker Compose, if running the containerized setup

The app does not currently use third-party npm packages.

## Run Locally

```sh
npm start
```

Open `http://localhost:3000`.

You can override the server port:

```sh
PORT=8080 npm start
```

## Run With Docker Compose

```sh
docker compose up --build -d
```

Open `http://localhost:3000`.

The compose setup stores leaderboard data in the `wherami-data` Docker volume mounted at `/app/data`.

To stop the service:

```sh
docker compose down
```

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port used by the Node server. |
| `DATA_DIR` | `./data` | Directory that contains `leaderboard.json`. |
| `NODE_ENV` | unset locally, `production` in Docker | Runtime environment value. |

## Leaderboard API

The server exposes one JSON endpoint:

```text
GET  /api/leaderboard
POST /api/leaderboard
```

`GET /api/leaderboard` returns the top 10 leaderboard entries.

`POST /api/leaderboard` accepts a completed 20-round score:

```json
{
  "name": "Player",
  "score": 17,
  "accuracy": 85,
  "correct": 17,
  "rounds": 20,
  "createdAt": 1710000000000
}
```

The server validates the submitted score before storing it, then rewrites `leaderboard.json` with the top 10 entries sorted by score, accuracy, and creation time.

## Photo Dataset

Photos are expected to follow this layout:

```text
photos/<City>/<00000>.jpg
```

The current game deck uses five city folders and numbered files from `00100.jpg` to `00199.jpg`:

- `photos/Boston/`
- `photos/London/`
- `photos/Montreal/`
- `photos/Paris/`
- `photos/Quebec/`

If you add or remove cities, update the `cities` array in `app.js` and make sure the corresponding photo files exist.

## Deployment Notes

The included `nginx.whereami.alexeber.fr.conf` is an example reverse-proxy configuration that forwards traffic to the Node server on `127.0.0.1:3000` and uses Certbot-managed TLS certificates.

For a container deployment, keep `/app/data` mounted as a persistent volume so leaderboard entries survive container rebuilds and restarts.
