from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel

from app.database import get_connection
from app.auth import verify_password, create_access_token
from app.dependencies import get_current_user_id


router = APIRouter(prefix="/api/auth", tags=["Authentication"])


class LoginRequest(BaseModel):
    username: str
    password: str


def _get_roles(cur, user_id: int) -> list[str]:
    cur.execute("""
        SELECT r.role_name
        FROM risklens.user_roles ur
        JOIN risklens.roles r
            ON r.role_id = ur.role_id
        WHERE ur.user_id = %s
        ORDER BY r.role_id
    """, (user_id,))

    return [row[0] for row in cur.fetchall()]


@router.post("/login")
def login(data: LoginRequest):
    username = data.username.strip()

    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT
                    user_id,
                    user_code,
                    full_name,
                    email,
                    department,
                    status,
                    password_hash
                FROM risklens.users
                WHERE LOWER(email) = LOWER(%s)
                   OR LOWER(user_code) = LOWER(%s)
            """, (username, username))

            user = cur.fetchone()

            if not user:
                raise HTTPException(
                    status_code=401,
                    detail="Invalid username or password"
                )

            (
                user_id,
                user_code,
                full_name,
                email,
                department,
                status,
                password_hash
            ) = user

            if status != "active":
                raise HTTPException(
                    status_code=403,
                    detail="User account is not active"
                )

            if not password_hash or not verify_password(
                data.password,
                password_hash
            ):
                raise HTTPException(
                    status_code=401,
                    detail="Invalid username or password"
                )

            roles = _get_roles(cur, user_id)

            token = create_access_token({
                "sub": str(user_id),
                "email": email,
                "roles": roles
            })

            return {
                "access_token": token,
                "token_type": "bearer",
                "user": {
                    "user_id": user_id,
                    "user_code": user_code,
                    "full_name": full_name,
                    "email": email,
                    "department": department,
                    "status": status,
                    "role": roles[0] if roles else None,
                    "roles": roles
                }
            }


@router.get("/me")
def get_me(user_id: int = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT
                    user_id,
                    user_code,
                    full_name,
                    email,
                    department,
                    status
                FROM risklens.users
                WHERE user_id = %s
            """, (user_id,))

            user = cur.fetchone()

            if not user:
                raise HTTPException(
                    status_code=401,
                    detail="Authenticated user no longer exists"
                )

            columns = [desc[0] for desc in cur.description]
            profile = dict(zip(columns, user))

            if profile["status"] != "active":
                raise HTTPException(
                    status_code=403,
                    detail="User account is not active"
                )

            roles = _get_roles(cur, user_id)

            profile["role"] = roles[0] if roles else None
            profile["roles"] = roles

            return profile
