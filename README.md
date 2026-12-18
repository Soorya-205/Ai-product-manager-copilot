# Ai-product-manager-copilot
AI-powered customer feedback intelligence platform that converts customer feedback into actionable product insights, feature prioritization and PRDs

## 🚀 Getting Started

Follow the steps below to set up and run the AI Product Manager Copilot project locally.

### Prerequisites

Make sure you have the following installed:

- Python 3.10+
- Node.js and npm
- Git
- VS Code (recommended)

### 1. Clone the Repository

```bash
git clone <your-repository-url>
cd AI-Product-Manager-Copilot
```

### 2. Backend Setup (FastAPI)

Navigate to the backend directory:

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv .venv
```

Activate the virtual environment.

**Windows (PowerShell):**

```powershell
.venv\Scripts\Activate.ps1
```

**macOS / Linux:**

```bash
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Start the backend server:

```bash
uvicorn app.main:app --reload
```

Backend URL: http://127.0.0.1:8000

API Documentation: http://127.0.0.1:8000/docs

### 3. Frontend Setup (React + Vite)

Open a new terminal and navigate to the frontend directory:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start the frontend development server:

```bash
npm run dev
```

Frontend URL: http://localhost:5173/

### 4. Running the Application

Make sure both backend and frontend servers are running simultaneously.

| Component | URL |
|---|---|
| Backend | http://127.0.0.1:8000 |
| API Documentation | http://127.0.0.1:8000/docs |
| Frontend | http://localhost:5173/ |

Open the frontend URL in your browser to access the application.

### 5. Stopping the Servers

To stop the servers, press:
 
```bash
Ctrl + C
```

in each terminal.

**Note:** Both the backend and frontend servers must be running for the application to function correctly.

### Optional: PostgreSQL storage

By default, uploaded data is kept in memory and is lost when the back end restarts. To keep it, you can use PostgreSQL. **This is optional**: if you skip it, the project runs exactly as before.

**1. Install PostgreSQL** (version 16 or 17) from https://www.postgresql.org/download/windows/. Keep the default port `5432` and remember the password you set for the `postgres` user.

**2. Create the database.** Open **SQL Shell (psql)**, press Enter four times, type your password, then run:

```
CREATE DATABASE productpilot;
```

**3. Install the driver** (from the `backend` folder, with the virtual environment active):

```
pip install -r requirements.txt
```

**4. Add this line to your own `backend/.env`** (use your real password, with no quotes and no spaces):

```
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/productpilot
```

If your password contains special characters such as `@ : / # ?`, URL-encode them (for example `@` becomes `%40`).

**5. Start the back end** as usual. After uploading data, restart the back end. You should see a line like:

```
[store] restored 'sample_feedback.csv' (215 rows) from PostgreSQL
```

You can also open http://127.0.0.1:8000/api/health, which shows `"persistent": true` when the database is connected.

**Notes**
- Never commit your `.env` file. It contains your password.
- Only the most recent upload is restored on start-up.
- While the tests run, the database is switched off on purpose, so tests never write into your real data.