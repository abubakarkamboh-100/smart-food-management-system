"""Report Generation router (CSV & PDF) — Part 4."""
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.models import User, UserRole
from app.services.report_service import VALID_REPORT_TYPES, generate_csv_report, generate_pdf_report
from app.utils.dependencies import get_current_active_user

router = APIRouter()

REPORT_ALLOWED_ROLES = {
    "donations": {UserRole.admin, UserRole.food_provider, UserRole.ngo},
    "distribution": {UserRole.admin, UserRole.food_provider, UserRole.ngo, UserRole.volunteer},
    "expiry": {UserRole.admin, UserRole.food_provider},
    "ngo-activity": {UserRole.admin, UserRole.ngo},
    "provider-activity": {UserRole.admin, UserRole.food_provider},
    "volunteer-delivery": {UserRole.admin, UserRole.volunteer},
    "impact": {UserRole.admin, UserRole.food_provider, UserRole.ngo},
    "matching-comparison": {UserRole.admin, UserRole.food_provider},
}


@router.get("/{report_type}")
def download_report(
    report_type: str,
    format: str = Query("csv", pattern="^(csv|pdf)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    if report_type not in VALID_REPORT_TYPES:
        raise HTTPException(status_code=404, detail=f"Unknown report type '{report_type}'.")

    allowed = REPORT_ALLOWED_ROLES.get(report_type, {UserRole.admin})
    if current_user.role not in allowed:
        raise HTTPException(status_code=403, detail="You do not have permission to access this report.")

    if format == "pdf":
        filename, content = generate_pdf_report(report_type, db, current_user)
        media_type = "application/pdf"
    else:
        filename, content = generate_csv_report(report_type, db, current_user)
        media_type = "text/csv; charset=utf-8"

    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
