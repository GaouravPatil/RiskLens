from fastapi import APIRouter, Depends, HTTPException
from psycopg2.extras import RealDictCursor

from app.database import get_connection
from app.dependencies import get_current_user

router = APIRouter(
    prefix="/api/transactions",
    tags=["Transactions"],
    dependencies=[Depends(get_current_user)],
)

SELECT_TRANSACTIONS = """
    SELECT transaction_id, transaction_code, account_id, transaction_timestamp,
           amount, currency, merchant, category, location, payment_method,
           channel, status, created_at
    FROM risklens.transactions
"""


@router.get("/")
def get_transactions():
    """List all transactions, newest first."""
    with get_connection() as conn:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(
                SELECT_TRANSACTIONS
                + " ORDER BY transaction_timestamp DESC, transaction_id DESC"
            )
            return cur.fetchall()


@router.get("/{transaction_id}")
def get_transaction(transaction_id: int):
    """Look up a transaction by its numeric database ID."""
    with get_connection() as conn:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(
                SELECT_TRANSACTIONS + " WHERE transaction_id = %s",
                (transaction_id,),
            )
            transaction = cur.fetchone()
            if transaction is None:
                raise HTTPException(status_code=404, detail="Transaction not found")
            return transaction
