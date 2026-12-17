import pytest
from httpx import AsyncClient
from core.config import settings
from core.security import create_access_token, verify_password

@pytest.mark.asyncio
async def test_login_success(async_client: AsyncClient, normal_user, monkeypatch):
    sent_codes = []

    async def capture_otp(recipient: str, otp: str):
        sent_codes.append((recipient, otp))

    monkeypatch.setattr("api.v1.endpoints.auth.send_login_otp", capture_otp)
    response = await async_client.post(
        f"{settings.API_V1_STR}/auth/login",
        data={"username": "testuser@example.com", "password": "password123"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["mfa_required"] is True
    assert "access_token" not in data
    assert sent_codes[0][0] == normal_user.email
    assert len(sent_codes[0][1]) == 6


@pytest.mark.asyncio
async def test_login_otp_verifies_and_returns_token(async_client: AsyncClient, normal_user, monkeypatch):
    sent_codes = []

    async def capture_otp(recipient: str, otp: str):
        sent_codes.append(otp)

    monkeypatch.setattr("api.v1.endpoints.auth.send_login_otp", capture_otp)
    login_response = await async_client.post(
        f"{settings.API_V1_STR}/auth/login",
        json={"email": normal_user.email, "password": "password123"},
    )
    assert login_response.status_code == 200

    response = await async_client.post(
        f"{settings.API_V1_STR}/auth/verify-otp",
        json={"email": normal_user.email, "otp": sent_codes[0]},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["access_token"]
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == normal_user.email
    assert normal_user.mfa_otp_hash is None


@pytest.mark.asyncio
async def test_configured_initial_admin_logs_in_without_otp(
    async_client: AsyncClient,
    normal_user,
    monkeypatch,
):
    monkeypatch.setattr(settings, "FIRST_SUPERUSER_EMAIL", normal_user.email)

    async def fail_if_otp_sent(recipient: str, otp: str):
        pytest.fail("Configured admin login must not send an OTP.")

    monkeypatch.setattr("api.v1.endpoints.auth.send_login_otp", fail_if_otp_sent)
    response = await async_client.post(
        f"{settings.API_V1_STR}/auth/login",
        json={"email": normal_user.email, "password": "password123"},
    )

    assert response.status_code == 200
    assert response.json()["access_token"]
    assert response.json()["user"]["is_superuser"] is True
    assert normal_user.is_superuser is True


@pytest.mark.asyncio
async def test_existing_admin_logs_in_without_otp(async_client: AsyncClient, superuser, monkeypatch):
    async def fail_if_otp_sent(recipient: str, otp: str):
        pytest.fail("Admin login must not send an OTP.")

    monkeypatch.setattr("api.v1.endpoints.auth.send_login_otp", fail_if_otp_sent)
    response = await async_client.post(
        f"{settings.API_V1_STR}/auth/login",
        json={"email": superuser.email, "password": "password123"},
    )

    assert response.status_code == 200
    assert response.json()["access_token"]
    assert response.json()["user"]["is_superuser"] is True


@pytest.mark.asyncio
async def test_login_otp_locks_after_five_incorrect_codes(async_client: AsyncClient, normal_user, monkeypatch):
    sent_codes = []

    async def capture_otp(recipient: str, otp: str):
        sent_codes.append(otp)

    monkeypatch.setattr("api.v1.endpoints.auth.send_login_otp", capture_otp)
    await async_client.post(
        f"{settings.API_V1_STR}/auth/login",
        json={"email": normal_user.email, "password": "password123"},
    )
    wrong_otp = "000000" if sent_codes[0] != "000000" else "000001"

    for attempt in range(5):
        response = await async_client.post(
            f"{settings.API_V1_STR}/auth/verify-otp",
            json={"email": normal_user.email, "otp": wrong_otp},
        )
        assert response.status_code == 400
        if attempt == 4:
            assert response.json()["detail"] == "Too many incorrect codes. Please log in again."

    assert normal_user.mfa_otp_hash is None


@pytest.mark.asyncio
async def test_login_email_failure_clears_otp(async_client: AsyncClient, normal_user, monkeypatch):
    async def fail_to_send(recipient: str, otp: str):
        raise RuntimeError("SMTP unavailable")

    monkeypatch.setattr("api.v1.endpoints.auth.send_login_otp", fail_to_send)
    response = await async_client.post(
        f"{settings.API_V1_STR}/auth/login",
        json={"email": normal_user.email, "password": "password123"},
    )

    assert response.status_code == 503
    assert response.json()["detail"] == "Unable to send the verification code. Please try again later."
    assert normal_user.mfa_otp_hash is None


@pytest.mark.asyncio
async def test_login_incorrect_password(async_client: AsyncClient, normal_user):
    response = await async_client.post(
        f"{settings.API_V1_STR}/auth/login",
        data={"username": "testuser@example.com", "password": "wrongpassword"}
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "Incorrect email or password"

@pytest.mark.asyncio
async def test_login_nonexistent_user_does_not_send_otp(async_client: AsyncClient, monkeypatch):
    async def fail_if_otp_sent(recipient: str, otp: str):
        pytest.fail("OTP must not be sent for an unregistered email.")

    monkeypatch.setattr("api.v1.endpoints.auth.send_login_otp", fail_if_otp_sent)
    response = await async_client.post(
        f"{settings.API_V1_STR}/auth/login",
        data={"username": "nobody@example.com", "password": "somepassword"}
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "This email address is not registered. Please sign up first."


@pytest.mark.asyncio
async def test_forgot_password_sends_email_otp(async_client: AsyncClient, normal_user, monkeypatch):
    sent_codes = []

    async def capture_otp(recipient: str, otp: str):
        sent_codes.append((recipient, otp))

    monkeypatch.setattr("api.v1.endpoints.auth.send_password_reset_otp", capture_otp)
    response = await async_client.post(
        f"{settings.API_V1_STR}/auth/forgot-password",
        json={"email": normal_user.email},
    )

    assert response.status_code == 200
    assert len(sent_codes) == 1
    assert sent_codes[0][0] == normal_user.email
    assert len(sent_codes[0][1]) == 6
    assert normal_user.password_reset_otp_hash != sent_codes[0][1]
    assert normal_user.password_reset_otp_expires_at is not None


@pytest.mark.asyncio
async def test_forgot_password_does_not_reveal_unknown_emails(async_client: AsyncClient, monkeypatch):
    async def fail_if_sent(recipient: str, otp: str):
        pytest.fail("A reset email must not be sent for an unknown account.")

    monkeypatch.setattr("api.v1.endpoints.auth.send_password_reset_otp", fail_if_sent)
    response = await async_client.post(
        f"{settings.API_V1_STR}/auth/forgot-password",
        json={"email": "nobody@example.com"},
    )

    assert response.status_code == 200
    assert "If an account exists" in response.json()["message"]


@pytest.mark.asyncio
async def test_reset_password_changes_password_and_consumes_code(
    async_client: AsyncClient,
    normal_user,
    monkeypatch,
):
    sent_codes = []

    async def capture_otp(recipient: str, otp: str):
        sent_codes.append(otp)

    monkeypatch.setattr("api.v1.endpoints.auth.send_password_reset_otp", capture_otp)
    await async_client.post(
        f"{settings.API_V1_STR}/auth/forgot-password",
        json={"email": normal_user.email},
    )
    response = await async_client.post(
        f"{settings.API_V1_STR}/auth/reset-password",
        json={
            "email": normal_user.email,
            "otp": sent_codes[0],
            "new_password": "updated-password",
        },
    )

    assert response.status_code == 200
    assert verify_password("updated-password", normal_user.hashed_password)
    assert normal_user.password_reset_otp_hash is None
    replay_response = await async_client.post(
        f"{settings.API_V1_STR}/auth/reset-password",
        json={
            "email": normal_user.email,
            "otp": sent_codes[0],
            "new_password": "another-password",
        },
    )
    assert replay_response.status_code == 400


@pytest.mark.asyncio
async def test_reset_password_locks_after_five_incorrect_codes(
    async_client: AsyncClient,
    normal_user,
    monkeypatch,
):
    sent_codes = []

    async def capture_otp(recipient: str, otp: str):
        sent_codes.append(otp)

    monkeypatch.setattr("api.v1.endpoints.auth.send_password_reset_otp", capture_otp)
    await async_client.post(
        f"{settings.API_V1_STR}/auth/forgot-password",
        json={"email": normal_user.email},
    )
    wrong_code = "000000" if sent_codes[0] != "000000" else "000001"
    for _ in range(5):
        response = await async_client.post(
            f"{settings.API_V1_STR}/auth/reset-password",
            json={
                "email": normal_user.email,
                "otp": wrong_code,
                "new_password": "updated-password",
            },
        )
        assert response.status_code == 400

    assert normal_user.password_reset_otp_hash is None
    assert response.json()["detail"] == "Too many incorrect codes. Request a new password reset code."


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
