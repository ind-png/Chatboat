"""Remove email verification, OTP, and pending registration fields."""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d1e4f6a8c0b2"
down_revision: Union[str, Sequence[str], None] = (
    "c8d0e2f4a6b8",
    "e81d6f4a2c90",
)
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


OBSOLETE_AUTH_COLUMNS = (
    "is_verified",
    "email_verification_code_hash",
    "email_verification_expires_at",
    "email_verification_sent_at",
    "email_verification_attempts",
    "mfa_otp_hash",
    "mfa_otp_expires_at",
    "mfa_otp_attempts",
    "password_reset_otp_hash",
    "password_reset_otp_expires_at",
    "password_reset_otp_attempts",
)


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "pending_registrations" in inspector.get_table_names():
        op.drop_table("pending_registrations")

    if "user" in inspector.get_table_names():
        existing_columns = {
            column["name"] for column in inspector.get_columns("user")
        }
        for column_name in OBSOLETE_AUTH_COLUMNS:
            if column_name in existing_columns:
                op.drop_column("user", column_name)


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_columns = {
        column["name"] for column in inspector.get_columns("user")
    }
    columns = {
        "is_verified": sa.Column(
            "is_verified", sa.Boolean(), nullable=False, server_default=sa.false()
        ),
        "email_verification_code_hash": sa.Column(
            "email_verification_code_hash", sa.String(length=64), nullable=True
        ),
        "email_verification_expires_at": sa.Column(
            "email_verification_expires_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
        "email_verification_sent_at": sa.Column(
            "email_verification_sent_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
        "email_verification_attempts": sa.Column(
            "email_verification_attempts",
            sa.Integer(),
            nullable=False,
            server_default="0",
        ),
        "mfa_otp_hash": sa.Column("mfa_otp_hash", sa.String(length=64), nullable=True),
        "mfa_otp_expires_at": sa.Column(
            "mfa_otp_expires_at", sa.DateTime(timezone=True), nullable=True
        ),
        "mfa_otp_attempts": sa.Column(
            "mfa_otp_attempts", sa.Integer(), nullable=False, server_default="0"
        ),
        "password_reset_otp_hash": sa.Column(
            "password_reset_otp_hash", sa.String(length=64), nullable=True
        ),
        "password_reset_otp_expires_at": sa.Column(
            "password_reset_otp_expires_at", sa.DateTime(timezone=True), nullable=True
        ),
        "password_reset_otp_attempts": sa.Column(
            "password_reset_otp_attempts",
            sa.Integer(),
            nullable=False,
            server_default="0",
        ),
    }
    for column_name, column in columns.items():
        if column_name not in existing_columns:
            op.add_column("user", column)

    if "pending_registrations" not in inspector.get_table_names():
        op.create_table(
            "pending_registrations",
            sa.Column("email", sa.String(length=255), nullable=False),
            sa.Column("hashed_password", sa.String(length=255), nullable=False),
            sa.Column("full_name", sa.String(length=255), nullable=True),
            sa.Column("otp_hash", sa.String(length=64), nullable=False),
            sa.Column("otp_expires_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column(
                "otp_attempts", sa.Integer(), nullable=False, server_default="0"
            ),
            sa.PrimaryKeyConstraint("email"),
        )
