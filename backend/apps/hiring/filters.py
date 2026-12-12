import django_filters

from apps.hiring.models import AuditLog, Candidate, Job


class JobFilter(django_filters.FilterSet):
    q = django_filters.CharFilter(method="filter_q")

    class Meta:
        model = Job
        fields = ["status", "department", "employment_type"]

    def filter_q(self, queryset, name, value):
        return queryset.filter(title__icontains=value) | queryset.filter(
            description__icontains=value
        )


class CandidateFilter(django_filters.FilterSet):
    stage = django_filters.CharFilter()
    job = django_filters.NumberFilter(field_name="job_id")
    skill = django_filters.CharFilter(method="filter_skill")
    min_exp = django_filters.NumberFilter(field_name="experience_years", lookup_expr="gte")
    max_notice_days = django_filters.NumberFilter(
        field_name="notice_period_days", lookup_expr="lte"
    )
    q = django_filters.CharFilter(method="filter_q")

    class Meta:
        model = Candidate
        fields = ["stage", "job", "source"]

    def filter_skill(self, queryset, name, value):
        return queryset.filter(skills__icontains=value.strip().lower())

    def filter_q(self, queryset, name, value):
        return queryset.filter(full_name__icontains=value) | queryset.filter(email__icontains=value)


class AuditFilter(django_filters.FilterSet):
    entity_type = django_filters.CharFilter()
    actor = django_filters.NumberFilter(field_name="actor_id")
    action = django_filters.CharFilter()
    date_from = django_filters.IsoDateTimeFilter(field_name="created_at", lookup_expr="gte")
    date_to = django_filters.IsoDateTimeFilter(field_name="created_at", lookup_expr="lte")

    class Meta:
        model = AuditLog
        fields = ["entity_type", "actor", "action"]
