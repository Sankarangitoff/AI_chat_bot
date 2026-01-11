from django.urls import path
from . import views

urlpatterns = [
    path('', views.memory_list, name='memory_list'),
    path('<int:memory_id>/', views.memory_detail, name='memory_detail'),
]

