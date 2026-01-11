from django.contrib import admin
from .models import UserMemory


@admin.register(UserMemory)
class UserMemoryAdmin(admin.ModelAdmin):
    list_display = ['id', 'user', 'fact_preview', 'created_at', 'updated_at', 'is_active']
    list_filter = ['is_active', 'created_at']
    search_fields = ['fact', 'user__username']
    readonly_fields = ['created_at', 'updated_at']

    def fact_preview(self, obj):
        return obj.fact[:50] + '...' if len(obj.fact) > 50 else obj.fact
    fact_preview.short_description = 'Fact'

