"""Add email verification fields."""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "e81d6f4a2c90"
down_revision: Union[str, Sequence[str], None] = "f4b6d8e0a2c3"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


EMAIL_VERIFICATION_COLUMNS = {
    "email_verification_code_hash": sa.Column(
        "email_verification_code_hash", sa.String(length=64), nullable=True
    ),
    "email_verification_expires_at": sa.Column(
        "email_verification_expires_at", sa.DateTime(timezone=True), nullable=True
    ),
    "email_verification_sent_at": sa.Column(
        "email_verification_sent_at", sa.DateTime(timezone=True), nullable=True
    ),
    "email_verification_attempts": sa.Column(
        "email_verification_attempts",
        sa.Integer(),
        nullable=False,
        server_default="0",
    ),
}


def upgrade() -> None:
    existing_columns = {
        column["name"] for column in sa.inspect(op.get_bind()).get_columns("user")
    }
    for column_name, column in EMAIL_VERIFICATION_COLUMNS.items():
        if column_name not in existing_columns:
            op.add_column("user", column)


def downgrade() -> None:
    existing_columns = {
        column["name"] for column in sa.inspect(op.get_bind()).get_columns("user")
    }
    for column_name in reversed(tuple(EMAIL_VERIFICATION_COLUMNS)):
        if column_name in existing_columns:
            op.drop_column("user", column_name)
