from decimal import Decimal

import pytest
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.hiring.models import Candidate, Job


@pytest.fixture
def api():
    return APIClient()


def make_user(email, role, name):
    return User.objects.create_user(email=email, password="testpass123", full_name=name, role=role)


@pytest.fixture
def admin(db):
    return make_user("admin@test.dev", User.Role.ADMIN, "Admin Person")


@pytest.fixture
def recruiter(db):
    return make_user("recruiter@test.dev", User.Role.RECRUITER, "Riya Kapoor")


@pytest.fixture
def viewer(db):
    return make_user("viewer@test.dev", User.Role.VIEWER, "Dev Patel")


@pytest.fixture
def own_job(db, recruiter):
    return Job.objects.create(
        title="Backend Engineer",
        department="Engineering",
        location="Bengaluru",
        status=Job.Status.OPEN,
        owner=recruiter,
        required_skills=["python"],
    )


@pytest.fixture
def other_job(db, admin):
    return Job.objects.create(
        title="Product Designer",
        department="Design",
        location="Mumbai",
        status=Job.Status.OPEN,
        owner=admin,
        required_skills=["figma"],
    )


@pytest.fixture
def candidate(db, own_job):
    return Candidate.objects.create(
        full_name="Ananya Iyer",
        email="ananya.iyer@test.dev",
        job=own_job,
        stage=Candidate.Stage.SCREENING,
        skills=["python", "django"],
        experience_years=Decimal("3.5"),
        notice_period_days=15,
        expected_salary=1200000,
    )


@pytest.fixture
def admin_client(admin):
    client = APIClient()
    client.force_authenticate(admin)
    return client


@pytest.fixture
def recruiter_client(recruiter):
    client = APIClient()
    client.force_authenticate(recruiter)
    return client


@pytest.fixture
def viewer_client(viewer):
    client = APIClient()
    client.force_authenticate(viewer)
    return client
