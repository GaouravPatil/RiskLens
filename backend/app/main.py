import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes import auth, risks, simulation, transactions

app = FastAPI(
    title="RiskLens API",
    description="Risk analytics and investigation API",
    version="1.0.0"
)
# CORS
origins = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in origins.split(",") if o.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(transactions.router)
app.include_router(risks.router)
app.include_router(auth.router)
app.include_router(simulation.router)


@app.get("/")
def root():
    return {
        "service": "RiskLens",
        "status": "running"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy"
    }
