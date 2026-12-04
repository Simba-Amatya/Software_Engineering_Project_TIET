# MarketLens

A web application for tracking Indian stocks. It combines a live market dashboard, a personal watchlist with alerts, a stock-only news feed and a machine learning price forecaster.

Built for **UCS503 - Software Engineering Lab** at Thapar Institute of Engineering & Technology (TIET), Patiala.

## Team

| Name | Roll No. |
| --- | --- |
| Amatya Simba | 1024170346 |
| Akshat Prakash Singh | 1024170348 |
| Aayush A Sapra | 1024170351 |

## Features

- **Authentication**: register and log in with validation and hashed passwords; protected routes
- **Live dashboard**: NIFTY 50, SENSEX, NIFTY BANK and NIFTY IT, plus a watchlist with price, change and percent change
- **Stock charts**: 1D, 1W, 1M and 1Y ranges
- **Search and watchlist**: search any NSE / BSE stock, add it, star favourites
- **Notifications**: in-app bell for large price moves, index moves, watchlist and ML events
- **News**: stock-only headlines by sector (Market, Indices, Banking, IT, Auto, Pharma, Energy) or by a single stock
- **ML Lab**: choose a stock and a horizon (1 to 30 days), run the model, see MSE, MAE, R2, the forecast and test predictions
- **Resilience**: server-side caching, automatic pause when the data source rate-limits (HTTP 429), stale data is flagged, demo data is shown if the backend is unreachable

## Tech Stack

| Layer | Technology |
| --- | --- |
| Front end | React 19, TypeScript, Vite, React Router v7, Tailwind CSS v4, shadcn/ui, Recharts, Framer Motion, Lucide icons |
| Back end | PHP 8 on Apache (XAMPP), PDO, cURL |
| Database | MySQL / MariaDB managed with phpMyAdmin |
| ML service | Python REST service (XGBoost) on port 8000 |
| Data sources | Yahoo Finance (prices, history, search), Google News RSS (headlines) |

> Note: all imports use `react-router` (not `react-router-dom`).

## Architecture

```
Browser (React SPA, :5173)
   |  REST / JSON
   +--> Apache + PHP (marketlens-api, :80) --> MySQL (users)
   |         |--> Yahoo Finance   (quotes, history, search)
   |         |--> Google News RSS (news)
   |         `--> temp-folder JSON cache
   `--> Python ML service (:8000)
```

## Project Structure

```
marketlens-api/            PHP backend (copy to the XAMPP htdocs folder)
  config.php               CORS headers and PDO connection
  register.php, login.php  authentication
  stocks.php               quotes and history (cache, failover, 429 cooldown)
  search.php               stock search
  news.php                 stock-only news
  test.php                 database connection check

src/
  pages/                   Landing, Auth, Dashboard, MlLab, News, NotFound
  components/              AppHeader, Navbar, StockChart, RequireAuth, LogoDropdown, ui/
  contexts/                AuthContext
  lib/                     stockApi.ts, newsApi.ts, notifications.ts, ml/mlApi.ts
  data/                    mockData.ts (demo fallback)
  index.css                theme colours
  main.tsx                 routes
public/                    logo.svg and other static files
```

## Getting Started

### 1. Start XAMPP

```bash
sudo /opt/lampp/lampp start
sudo /opt/lampp/lampp status     # Apache and MySQL should be running
```

### 2. Create the database

1. Open `http://localhost/phpmyadmin`
2. Create a database named `marketlens` (collation `utf8mb4_general_ci`)
3. Open the **SQL** tab and run:

```sql
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### 3. Install the PHP API

```bash
sudo cp -r marketlens-api /opt/lampp/htdocs/
```

Check it at `http://localhost/marketlens-api/test.php`. It should report a working database connection.

The default XAMPP login (`root`, empty password) is set in `marketlens-api/config.php`. Change it there if your MySQL user is different.

### 4. Start the ML service

Start the Python ML service so it listens on `http://localhost:8000` and provides:

- `GET /symbols`
- `POST /predict` with `{ "symbol": "...", "horizon": 1-30 }`

### 5. Run the front end

```bash
bun install        # or: npm install
bun run dev        # or: npm run dev
```

Open `http://localhost:5173`.

## Configuration

| What | Where | Default |
| --- | --- | --- |
| PHP API base URL | `src/lib/stockApi.ts`, `src/lib/newsApi.ts` | `http://localhost/marketlens-api` |
| ML service URL | `src/lib/ml/mlApi.ts` | `http://localhost:8000` |
| Allowed front end origin (CORS) | `marketlens-api/config.php` | `http://localhost:5173` |
| Database credentials | `marketlens-api/config.php` | `root` / empty password |

The front end must run on port **5173**, or the CORS origin in `config.php` must be changed to match.

## API Endpoints

| Endpoint | Method | Parameters | Returns |
| --- | --- | --- | --- |
| `register.php` | POST | `name`, `email`, `password` | `{ success, message }` |
| `login.php` | POST | `email`, `password` | `{ success, user }` |
| `stocks.php` | GET | `symbol`, optional `range` = `1D` `1W` `1M` `1Y` | quote or history |
| `search.php` | GET | `q` (2 to 40 characters) | matching symbols |
| `news.php` | GET | `topic` (`market`, `indices`, `banking`, `it`, `auto`, `pharma`, `energy`) or `symbol` | headlines |

Add `&debug=1` to `news.php` to see what each upstream request returned.

## Caching

Responses are cached as JSON files in the server temp folder:

| Data | Time to live |
| --- | --- |
| Quote | 10 s |
| 1D chart | 30 s |
| 1W chart | 2 min |
| 1M chart | 10 min |
| 1Y chart | 1 h |
| Search | 10 min |
| News | 5 min |

If Yahoo Finance answers HTTP 429, the server stops calling it for 2 minutes and serves the saved copy. Stale responses carry a `stale` flag and the dashboard shows a delayed warning.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| "Backend unreachable - showing demo data" | Start Apache; check `http://localhost/marketlens-api/stocks.php?symbol=TCS` |
| Prices stuck or delayed | Yahoo may be rate-limiting your IP (HTTP 429). Close extra tabs and wait; cached data is used meanwhile |
| News tab empty or error | Open `news.php?topic=market&debug=1` and check the `http` values. Needs internet access |
| ML Lab error | Make sure the Python service is running on port 8000 |
| CORS error in the browser console | Run the front end on port 5173 or update the origin in `config.php` |
| Tab icon not updating | Replace `public/logo.svg` (not only `src/assets/logo.svg`) and hard refresh with Ctrl+Shift+R |

## Known Limitations

- The login session is kept in the browser (`localStorage`); a token or server session would be needed for production.
- Watchlist, favourites and notifications are stored per browser, not in the database.
- Free Yahoo Finance data can be delayed or rate limited.
- Forecasts are for learning only and are not investment advice.

## License

Academic project for UCS503, TIET Patiala.
