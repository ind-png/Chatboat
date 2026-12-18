import pytest
from httpx import AsyncClient

from core.config import settings
from core.security import create_access_token, verify_password


@pytest.mark.asyncio
async def test_login_returns_token_directly(async_client: AsyncClient, normal_user):
    response = await async_client.post(
        f"{settings.API_V1_STR}/auth/login",
        json={"email": normal_user.email, "password": "password123"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["access_token"]
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == normal_user.email
    assert data["user"]["is_superuser"] is False


@pytest.mark.asyncio
async def test_login_accepts_form_credentials(async_client: AsyncClient, normal_user):
    response = await async_client.post(
        f"{settings.API_V1_STR}/auth/login",
        data={"username": normal_user.email, "password": "password123"},
    )

    assert response.status_code == 200
    assert response.json()["access_token"]


@pytest.mark.asyncio
async def test_login_rejects_incorrect_password(async_client: AsyncClient, normal_user):
    response = await async_client.post(
        f"{settings.API_V1_STR}/auth/login",
        json={"email": normal_user.email, "password": "wrong-password"},
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Incorrect email or password"


@pytest.mark.asyncio
async def test_login_rejects_inactive_user(async_client: AsyncClient, normal_user, db_session):
    normal_user.is_active = False
    await db_session.commit()

    response = await async_client.post(
        f"{settings.API_V1_STR}/auth/login",
        json={"email": normal_user.email, "password": "password123"},
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Inactive user account"


@pytest.mark.asyncio
async def test_email_auth_routes_are_removed(async_client: AsyncClient):
    for route in ("verify-otp", "verify-registration-otp", "forgot-password", "reset-password"):
        response = await async_client.post(f"{settings.API_V1_STR}/auth/{route}", json={})
        assert response.status_code == 404


@pytest.mark.asyncio
async def test_authenticated_user_can_change_password(async_client: AsyncClient, normal_user):
    token = create_access_token(subject=str(normal_user.id))
    headers = {"Authorization": f"Bearer {token}"}

    wrong_current_response = await async_client.post(
        f"{settings.API_V1_STR}/auth/change-password",
        headers=headers,
        json={"current_password": "wrong-password", "new_password": "updated-password"},
    )
    assert wrong_current_response.status_code == 400

    response = await async_client.post(
        f"{settings.API_V1_STR}/auth/change-password",
        headers=headers,
        json={"current_password": "password123", "new_password": "updated-password"},
    )

    assert response.status_code == 200
    assert verify_password("updated-password", normal_user.hashed_password)
