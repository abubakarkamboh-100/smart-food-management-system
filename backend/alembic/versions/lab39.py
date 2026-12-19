"""Storage sensor samples and one-use account recovery."""

from alembic import op
import sqlalchemy as sa

revision = "lab39"
down_revision = "48c2b09f9da1"


def upgrade():
    if not sa.inspect(op.get_bind()).has_table("storage_readings"):
        op.create_table(
            "storage_readings",
            sa.Column("id", sa.Integer, primary_key=True),
            sa.Column("recorded", sa.DateTime(timezone=True)),
            sa.Column("temperature", sa.Float),
            sa.Column("humidity", sa.Float),
            sa.Column("kg", sa.Float),
            sa.Column("source", sa.String(30)),
        )
    if not sa.inspect(op.get_bind()).has_table("password_resets"):
        op.create_table(
            "password_resets",
            sa.Column("digest", sa.String(64), primary_key=True),
            sa.Column("uid", sa.Integer, index=True),
            sa.Column("expiry", sa.DateTime(timezone=True)),
        )


def downgrade():
    op.drop_table("password_resets")
    op.drop_table("storage_readings")
