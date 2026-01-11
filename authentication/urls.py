from django.urls import path
from . import views

urlpatterns = [
    path('register/', views.register, name='register'),
    path('login/', views.login, name='login'),
    path('logout/', views.logout, name='logout'),
    path('current-user/', views.current_user, name='current_user'),
    # Admin endpoints
    path('admin/login/', views.admin_login, name='admin_login'),
    path('admin/users/', views.admin_users, name='admin_users'),
    path('admin/users/<int:user_id>/chats/', views.admin_user_chats, name='admin_user_chats'),
    path('admin/chats/<int:chat_id>/', views.admin_delete_chat, name='admin_delete_chat'),
    path('admin/chats/<int:chat_id>/messages/', views.admin_chat_messages, name='admin_chat_messages'),
    path('admin/users/<int:user_id>/', views.admin_delete_user, name='admin_delete_user'),
]

