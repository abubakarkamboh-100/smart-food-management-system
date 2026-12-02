"""
Report Generation Service — Part 4.
Generates role-scoped CSV and PDF reports strictly from PostgreSQL records.
"""
import csv
import io
from datetime import datetime, timezone
from typing import Any, Dict, List, Tuple

from fpdf import FPDF
from sqlalchemy.orm import Session

from app.models.models import (
    DeliveryTask,
    DonationRequest,
    DonorProfile,
    FoodItem,
    FoodStatus,
    OrganizationProfile,
    PickupSchedule,
    SurplusFood,
    User,
    UserRole,
)
from app.services.analytics_service import get_admin_analytics, get_food_impact
from app.services.matching_service import compare_matching_algorithms

VALID_REPORT_TYPES = {
    "donations",
    "distribution",
    "expiry",
    "ngo-activity",
    "provider-activity",
    "volunteer-delivery",
    "impact",
    "matching-comparison",
}


def _collect_report_rows(
    report_type: str,
    db: Session,
    current_user: User,
) -> Tuple[str, List[str], List[List[Any]]]:
    """Return (title, headers, rows) scoped by current_user.role."""
    role = current_user.role
    surplus_by_id = {s.id: s for s in db.query(SurplusFood).all()}
    food_by_id = {f.id: f for f in db.query(FoodItem).all()}
    users_by_id = {u.id: u for u in db.query(User).all()}
    reqs_by_id = {r.id: r for r in db.query(DonationRequest).all()}
    scheds_by_id = {s.id: s for s in db.query(PickupSchedule).all()}

    if report_type == "donations":
        headers = ["Request ID", "Food Item", "Category", "Quantity", "Unit", "Status", "NGO", "Created At"]
        reqs = db.query(DonationRequest).order_by(DonationRequest.created_at.desc()).all()
        rows = []
        for r in reqs:
            sf = surplus_by_id.get(r.surplus_food_id)
            fi = food_by_id.get(sf.food_item_id) if sf else None
            if role == UserRole.ngo and r.requester_id != current_user.id:
                continue
            if role == UserRole.food_provider and (not fi or fi.provider_id != current_user.id):
                continue
            if role == UserRole.volunteer:
                continue
            ngo_user = users_by_id.get(r.requester_id)
            rows.append([
                r.id,
                fi.name if fi else f"Surplus #{r.surplus_food_id}",
                fi.category.value if fi and hasattr(fi.category, "value") else "N/A",
                float(r.requested_quantity),
                r.unit,
                r.status.value,
                ngo_user.full_name if ngo_user else f"User #{r.requester_id}",
                r.created_at.strftime("%Y-%m-%d %H:%M") if r.created_at else "",
            ])
        return "Food Donation Report", headers, rows

    if report_type == "distribution":
        headers = ["Task ID", "Food Item", "Quantity", "Status", "Volunteer", "Pickup Address", "Delivered At"]
        tasks = db.query(DeliveryTask).order_by(DeliveryTask.created_at.desc()).all()
        rows = []
        for t in tasks:
            sched = scheds_by_id.get(t.pickup_schedule_id)
            dr = reqs_by_id.get(sched.donation_request_id) if sched else None
            sf = surplus_by_id.get(dr.surplus_food_id) if dr else None
            fi = food_by_id.get(sf.food_item_id) if sf else None
            if role == UserRole.volunteer and t.volunteer_id != current_user.id:
                continue
            if role == UserRole.ngo and (not dr or dr.requester_id != current_user.id):
                continue
            if role == UserRole.food_provider and (not fi or fi.provider_id != current_user.id):
                continue
            vol = users_by_id.get(t.volunteer_id) if t.volunteer_id else None
            rows.append([
                t.id,
                fi.name if fi else f"Task #{t.id}",
                f"{dr.requested_quantity} {dr.unit}" if dr else "N/A",
                t.status.value,
                vol.full_name if vol else "Unassigned",
                sched.pickup_address if sched and sched.pickup_address else "N/A",
                t.delivered_at.strftime("%Y-%m-%d %H:%M") if t.delivered_at else "Pending",
            ])
        return "Food Distribution & Delivery Report", headers, rows

    if report_type == "expiry":
        headers = ["Food ID", "Name", "Category", "Quantity", "Unit", "Status", "Expiry Datetime"]
        items = db.query(FoodItem).order_by(FoodItem.expiry_datetime.asc()).all()
        rows = []
        for f in items:
            if role == UserRole.food_provider and f.provider_id != current_user.id:
                continue
            if role in (UserRole.ngo, UserRole.volunteer):
                continue
            if f.status in (FoodStatus.expiring_soon, FoodStatus.expired):
                rows.append([
                    f.id,
                    f.name,
                    f.category.value if hasattr(f.category, "value") else str(f.category),
                    float(f.quantity),
                    f.unit,
                    f.status.value,
                    f.expiry_datetime.strftime("%Y-%m-%d %H:%M") if f.expiry_datetime else "",
                ])
        return "Food Expiry & Wastage Risk Report", headers, rows

    if report_type == "ngo-activity":
        analytics = get_admin_analytics(db)
        headers = ["NGO ID", "Organization Name", "Verification", "Total Requests", "Approved", "Completed", "Total Quantity"]
        rows = []
        for n in analytics["ngo_performance"]:
            if role == UserRole.ngo and n["ngo_id"] != current_user.id:
                continue
            if role in (UserRole.food_provider, UserRole.volunteer):
                continue
            rows.append([
                n["ngo_id"],
                n["org_name"],
                n["verification_status"],
                n["total_requests"],
                n["approved_requests"],
                n["completed_requests"],
                n["total_quantity"],
            ])
        return "NGO Activity Report", headers, rows

    if report_type == "provider-activity":
        analytics = get_admin_analytics(db)
        headers = ["Provider ID", "Business Name", "Food Listings", "Total Food Qty", "Surplus Listings", "Completed Donations"]
        rows = []
        for p in analytics["provider_performance"]:
            if role == UserRole.food_provider and p["provider_id"] != current_user.id:
                continue
            if role in (UserRole.ngo, UserRole.volunteer):
                continue
            rows.append([
                p["provider_id"],
                p["business_name"],
                p["total_listings"],
                p["total_food_quantity"],
                p["surplus_listings"],
                p["completed_donations"],
            ])
        return "Food Provider Activity Report", headers, rows

    if report_type == "volunteer-delivery":
        analytics = get_admin_analytics(db)
        headers = ["Volunteer ID", "Full Name", "Assigned Tasks", "Completed Tasks", "Completion Rate (%)"]
        rows = []
        for v in analytics["volunteer_performance"]:
            if role == UserRole.volunteer and v["volunteer_id"] != current_user.id:
                continue
            if role in (UserRole.food_provider, UserRole.ngo):
                continue
            rows.append([
                v["volunteer_id"],
                v["full_name"],
                v["assigned_tasks"],
                v["completed_tasks"],
                v["completion_rate_pct"],
            ])
        return "Volunteer Delivery Performance Report", headers, rows

    if report_type == "impact":
        impact = get_food_impact(db, user=current_user)
        headers = ["Metric", "Value"]
        rows = [
            ["Total Food Donated Quantity", impact["total_food_donated_quantity"]],
            ["Total Food Distributed Quantity", impact["total_food_distributed_quantity"]],
            ["Completed Donations", impact["completed_donations"]],
            ["NGOs Supported", impact["ngos_supported"]],
            ["Completed Deliveries", impact["completed_deliveries"]],
            ["People Served", impact["people_served"] if impact["people_served"] is not None else "Not Recorded"],
        ]
        for cat in impact["category_distribution"]:
            rows.append([f"Category: {cat['category']}", f"{cat['quantity']} ({cat['donations']} donations)"])
        return "Monthly Food Impact Report", headers, rows

    # matching-comparison
    comp = compare_matching_algorithms(db)
    headers = ["Metric", "Baseline (Nearest NGO)", "Proposed (Weighted)"]
    b, p = comp["baseline"], comp["proposed"]
    rows = [
        ["Scenarios Evaluated", comp["scenarios_evaluated"], comp["scenarios_evaluated"]],
        ["Matching Success Rate (%)", b["matching_success_rate_pct"], p["matching_success_rate_pct"]],
        ["Average Distance (km)", b["avg_distance_km"] or "N/A", p["avg_distance_km"] or "N/A"],
        ["Avg Quantity Compatibility (%)", b["avg_quantity_compatibility_pct"] or "N/A", p["avg_quantity_compatibility_pct"] or "N/A"],
        ["Avg Urgency Suitability (%)", b["avg_urgency_suitability_pct"] or "N/A", p["avg_urgency_suitability_pct"] or "N/A"],
        ["Successful Donation Rate (%)", b["successful_donation_rate_pct"], p["successful_donation_rate_pct"]],
    ]
    return "Smart Matching Algorithm Comparison Report", headers, rows


def generate_csv_report(report_type: str, db: Session, current_user: User) -> Tuple[str, bytes]:
    title, headers, rows = _collect_report_rows(report_type, db, current_user)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow([title])
    writer.writerow([f"Generated UTC: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S')}"])
    writer.writerow([])
    writer.writerow(headers)
    for r in rows:
        writer.writerow(r)
    filename = f"sfms_{report_type}_report.csv"
    return filename, buf.getvalue().encode("utf-8")


def generate_pdf_report(report_type: str, db: Session, current_user: User) -> Tuple[str, bytes]:
    title, headers, rows = _collect_report_rows(report_type, db, current_user)
    pdf = FPDF(orientation="L", unit="mm", format="A4")
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()

    # Header branded in Primary Green (#176B45)
    pdf.set_fill_color(23, 107, 69)
    pdf.set_text_color(255, 255, 255)
    pdf.set_font("Helvetica", "B", 14)
    pdf.cell(0, 11, f"Smart Food Management System - {title}", ln=True, fill=True)

    pdf.set_text_color(36, 51, 44)
    pdf.set_font("Helvetica", "", 9)
    pdf.cell(
        0,
        7,
        f"Generated UTC: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S')} | Role: {current_user.role.value}",
        ln=True,
    )
    pdf.ln(3)

    if not rows:
        pdf.set_font("Helvetica", "I", 10)
        pdf.cell(0, 10, "No records found for this report.", ln=True)
    else:
        usable_w = pdf.w - 20
        col_w = usable_w / max(1, len(headers))

        pdf.set_fill_color(233, 245, 236)
        pdf.set_font("Helvetica", "B", 8)
        for h in headers:
            pdf.cell(col_w, 8, str(h)[:24], border=1, fill=True)
        pdf.ln()

        pdf.set_font("Helvetica", "", 8)
        for row in rows[:200]:
            for val in row:
                txt = str(val).encode("latin-1", "replace").decode("latin-1")
                pdf.cell(col_w, 7, txt[:26], border=1)
            pdf.ln()

    filename = f"sfms_{report_type}_report.pdf"
    return filename, bytes(pdf.output())
