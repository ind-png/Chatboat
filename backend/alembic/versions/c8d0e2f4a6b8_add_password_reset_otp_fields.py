"""Add expiring password reset OTP fields."""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c8d0e2f4a6b8"
down_revision: Union[str, Sequence[str], None] = "f4b6d8e0a2c3"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    existing_columns = {
        column["name"] for column in sa.inspect(op.get_bind()).get_columns("user")
    }
    if "password_reset_otp_hash" not in existing_columns:
        op.add_column(
            "user",
            sa.Column("password_reset_otp_hash", sa.String(length=64), nullable=True),
        )
    if "password_reset_otp_expires_at" not in existing_columns:
        op.add_column(
            "user",
            sa.Column("password_reset_otp_expires_at", sa.DateTime(timezone=True), nullable=True),
        )
    if "password_reset_otp_attempts" not in existing_columns:
        op.add_column(
            "user",
            sa.Column(
                "password_reset_otp_attempts",
                sa.Integer(),
                nullable=False,
                server_default="0",
            ),
        )


def downgrade() -> None:
    existing_columns = {
        column["name"] for column in sa.inspect(op.get_bind()).get_columns("user")
    }
    for column_name in (
        "password_reset_otp_attempts",
        "password_reset_otp_expires_at",
        "password_reset_otp_hash",
    ):
        if column_name in existing_columns:
            op.drop_column("user", column_name)
