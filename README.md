# Easy Flow

Easy Flow is a small accounting and sales web app (Thai-language UI). It has a React front end (Vite) and a small Node.js API server that stores data in a local SQLite database.

Version: 2.1.0

## Requirements

- **Node.js 22.5 or newer** (the server uses the built-in `node:sqlite` module). Node 22.13+ or 23.4+ is recommended. Check with `node -v`.
- **npm** (installed with Node.js).
- **Git** (only if you clone from GitHub).
- Windows, macOS or Linux. The app was developed on Windows.

## 1. Get the code

```bash
git clone https://github.com/drpasidth/easy-flow.git
cd easy-flow
```

Or download the ZIP from GitHub, extract it, and open a terminal in the folder.

## 2. Install dependencies

```bash
npm install
```

## 3. Set up the database

The database file is **not** stored in GitHub (it contains company data). The server creates `data/easyflow.db` on first start if it is missing.

To use existing data, copy your database file into the `data` folder:

```
easy-flow/
└─ data/
   └─ easyflow.db
```

To keep the database somewhere else, set the `EASYFLOW_DB` environment variable to the full file path before starting the server (see Configuration below).

All media files are kept in the `data/media/` folder, each type in its own sub-folder:

- `data/media/documents/` — sent PDF documents (for example PO PDFs)
- `data/media/ocr-images/` — photos saved from phones for AI-OCR

Copy the whole `data/media/` folder too if you are moving an existing installation.

## 4. Start the app

Easy Flow has two parts. Run both, each in its own terminal.

**Terminal 1: API server (port 3003)**

```bash
npm run server
```

You should see: `EasyFlow API listening on http://localhost:3003`

**Terminal 2: web app (port 5173)**

```bash
npm run dev
```

Open http://localhost:5173 in a browser.

### Use from another device on the same Wi-Fi

The Vite dev server listens on the local network. Find this PC's IP address (for example `192.168.1.20` with `ipconfig` on Windows), then open `http://192.168.1.20:5173` on a phone or another PC. Windows Firewall may ask for permission the first time; allow it on private networks.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3003` | Port for the API server. If you change it, also change the `/api` proxy target in `vite.config.js`. |
| `EASYFLOW_DB` | `data/easyflow.db` | Full path to the SQLite database file. |

Windows PowerShell example:

```powershell
$env:PORT=3003; $env:EASYFLOW_DB="D:\EasyFlowData\easyflow.db"; npm run server
```

Windows Command Prompt example:

```bat
set EASYFLOW_DB=D:\EasyFlowData\easyflow.db
npm run server
```

Email sending (quotations, invoices, and so on) uses the SMTP settings entered in the app under Company Settings. No email settings are stored in the code.

## Production build

To build static files for hosting:

```bash
npm run build
```

The output is in `dist/`. Preview it locally with `npm run preview`. The API server must still be running for the app to work.

## Troubleshooting

- **`Port 3003 is already in use`**: another API server is running. Stop it, or start this one on another port (see Configuration).
- **`node:sqlite` errors or `ERR_UNKNOWN_BUILTIN_MODULE`**: your Node.js version is too old. Install Node 22.13+ or 23.4+.
- **Page loads but data does not appear**: make sure the API server (`npm run server`) is running in its own terminal.
- **Phone cannot open the app**: check that both devices are on the same network and that the firewall allows port 5173 and 3003.
- **Chart of accounts is wrong after import**: the chart is loaded from `chart_of_accounts.csv` and the database. Check the file and re-import from the app.

## Project layout

```
server/      API server (Node.js) and SQLite access
src/         React front end (components, utils, i18n)
data/        SQLite database and documents (not in GitHub)
chart_of_accounts.csv   Standard chart of accounts
```

## Versions

- **2.1.0**: Document numbering and company settings updates; invoice, quotation, receipt and credit/debit note screen updates; employee import/export in Payroll Settings; Express chart of accounts support; version bump.
- **2.0.0**: Bank Reconciliation statement under Financial Statements (per bank account: opening balance, movements with running balance, closing balance, and comparison with the bank statement balance); version bump.
- **1.1.0**: Sales order list actions moved into an Actions menu; VAT, WHT, inventory and payment-order reports; document numbering and related updates.
- **1.0.0**: first release.
