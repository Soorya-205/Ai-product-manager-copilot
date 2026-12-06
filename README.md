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

