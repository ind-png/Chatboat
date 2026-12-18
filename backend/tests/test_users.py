import pytest
from httpx import AsyncClient
from sqlalchemy.future import select

from core.config import settings
from core.security import create_access_token, verify_password
from models.user import User


@pytest.mark.asyncio
async def test_get_users_as_superuser(async_client: AsyncClient, superuser):
    token = create_access_token(superuser.id)
    response = await async_client.get(
        f"{settings.API_V1_STR}/users/",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    assert isinstance(response.json(), list)


@pytest.mark.asyncio
async def test_get_users_as_normal_user(async_client: AsyncClient, normal_user):
    token = create_access_token(normal_user.id)
    response = await async_client.get(
        f"{settings.API_V1_STR}/users/",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_create_user_as_superuser(async_client: AsyncClient, superuser):
    token = create_access_token(superuser.id)
    user_data = {
        "email": "newuser@example.com",
        "password": "newpassword123",
        "full_name": "New User",
    }
    response = await async_client.post(
        f"{settings.API_V1_STR}/users/",
        json=user_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 201
    assert response.json()["email"] == "newuser@example.com"


@pytest.mark.asyncio
async def test_create_duplicate_user(async_client: AsyncClient, superuser, normal_user):
    token = create_access_token(superuser.id)
    response = await async_client.post(
        f"{settings.API_V1_STR}/users/",
        json={
            "email": normal_user.email,
            "password": "password123",
            "full_name": "Duplicate User",
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "The user with this email already exists in the system."


@pytest.mark.asyncio
async def test_public_registration_creates_regular_user_directly(
    async_client: AsyncClient,
    db_session,
    monkeypatch,
):
    email = "owner@example.com"
    monkeypatch.setattr(settings, "FIRST_SUPERUSER_EMAIL", email)
    response = await async_client.post(
        f"{settings.API_V1_STR}/auth/register",
        json={
            "email": email,
            "password": "password123",
            "full_name": "New User",
            "is_superuser": True,
        },
    )

    assert response.status_code == 201
    data = response.json()
    assert data["access_token"]
    assert data["user"]["is_superuser"] is False

    result = await db_session.execute(select(User).where(User.email == email))
    created_user = result.scalars().first()
    assert created_user is not None
    assert created_user.is_superuser is False
    assert verify_password("password123", created_user.hashed_password)


@pytest.mark.asyncio
async def test_public_registration_rejects_duplicate_user(
    async_client: AsyncClient,
    normal_user,
):
    response = await async_client.post(
        f"{settings.API_V1_STR}/auth/register",
        json={"email": normal_user.email, "password": "password123"},
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "A user with this email already exists in the system."


@pytest.mark.asyncio
async def test_email_address_does_not_grant_admin_role(
    async_client: AsyncClient,
    normal_user,
    db_session,
):
    normal_user.email = "user@gmail.com"
    await db_session.commit()
    token = create_access_token(normal_user.id)

    response = await async_client.get(
        f"{settings.API_V1_STR}/users/",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_update_user_admin_access(async_client: AsyncClient, superuser, normal_user):
    token = create_access_token(superuser.id)
    headers = {"Authorization": f"Bearer {token}"}
    endpoint = f"{settings.API_V1_STR}/users/{normal_user.id}"

    grant_response = await async_client.patch(endpoint, json={"is_superuser": True}, headers=headers)
    assert grant_response.status_code == 200
    assert grant_response.json()["is_superuser"] is True

    revoke_response = await async_client.patch(endpoint, json={"is_superuser": False}, headers=headers)
    assert revoke_response.status_code == 200
    assert revoke_response.json()["is_superuser"] is False


@pytest.mark.asyncio
async def test_admin_can_reset_user_password(async_client: AsyncClient, superuser, normal_user):
    token = create_access_token(superuser.id)
    temporary_password = "temporary-password-123"
    response = await async_client.patch(
        f"{settings.API_V1_STR}/users/{normal_user.id}",
        json={"password": temporary_password},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert verify_password(temporary_password, normal_user.hashed_password)


@pytest.mark.asyncio
async def test_update_user_admin_access_requires_admin(async_client: AsyncClient, normal_user):
    token = create_access_token(normal_user.id)
    response = await async_client.patch(
        f"{settings.API_V1_STR}/users/{normal_user.id}",
        json={"is_superuser": True},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_delete_user_requires_admin_and_prevents_self_delete(
    async_client: AsyncClient,
    normal_user,
    superuser,
):
    user_token = create_access_token(normal_user.id)
    admin_token = create_access_token(superuser.id)

    denied = await async_client.delete(
        f"{settings.API_V1_STR}/users/{normal_user.id}",
        headers={"Authorization": f"Bearer {user_token}"},
    )
    assert denied.status_code == 403

    self_delete = await async_client.delete(
        f"{settings.API_V1_STR}/users/{superuser.id}",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert self_delete.status_code == 400

    deleted = await async_client.delete(
        f"{settings.API_V1_STR}/users/{normal_user.id}",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert deleted.status_code == 204
