"""Add SIP scorecard fields to analysis runs."""

from alembic import op
import sqlalchemy as sa


revision = "20260504_0002"
down_revision = "20260326_0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("analysis_runs", sa.Column("sip_verdict", sa.String(length=64), nullable=True))
    op.add_column("analysis_runs", sa.Column("sip_weighted_score", sa.Float(), nullable=True))
    op.add_column("analysis_runs", sa.Column("sip_confidence_score", sa.Float(), nullable=True))
    op.add_column("analysis_runs", sa.Column("sip_scorecard_json", sa.JSON(), nullable=True))


def downgrade() -> None:
    op.drop_column("analysis_runs", "sip_scorecard_json")
    op.drop_column("analysis_runs", "sip_confidence_score")
    op.drop_column("analysis_runs", "sip_weighted_score")
    op.drop_column("analysis_runs", "sip_verdict")
