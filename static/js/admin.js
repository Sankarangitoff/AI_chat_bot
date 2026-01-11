// API Base URL
const API_BASE = '/api';

// Authentication State
let authToken = localStorage.getItem('authToken');
let currentUser = null;

// Auth Helper Functions
function getAuthHeaders(includeContentType = true) {
    const headers = {};
    if (includeContentType) {
        headers['Content-Type'] = 'application/json';
    }
    if (authToken) {
        headers['Authorization'] = `Token ${authToken}`;
    }
    return headers;
}

async function checkAuth() {
    if (!authToken) {
        showAuthModal();
        return false;
    }
    try {
        const response = await fetch(`${API_BASE}/auth/current-user/`, {
            headers: getAuthHeaders()
        });
        if (response.ok) {
            currentUser = await response.json();
            // Check if user is staff/admin
            if (!currentUser.is_staff) {
                alert('Access denied. Admin privileges required.');
                localStorage.removeItem('authToken');
                authToken = null;
                currentUser = null;
                showAuthModal();
                return false;
            }
            return true;
        } else {
            localStorage.removeItem('authToken');
            authToken = null;
            showAuthModal();
            return false;
        }
    } catch (error) {
        console.error('Auth check failed:', error);
        showAuthModal();
        return false;
    }
}

function showAuthModal() {
    document.getElementById('authModal').style.display = 'flex';
    document.getElementById('adminPanel').style.display = 'none';
    clearAuthForm();
}

function hideAuthModal() {
    document.getElementById('authModal').style.display = 'none';
    document.getElementById('adminPanel').style.display = 'block';
}

function clearAuthForm() {
    document.getElementById('adminLoginUsername').value = '';
    document.getElementById('adminLoginPassword').value = '';
    const errorDiv = document.getElementById('adminLoginError');
    errorDiv.textContent = '';
    errorDiv.style.display = 'none';
}

function setAuthToken(token, user) {
    authToken = token;
    localStorage.setItem('authToken', token);
    currentUser = user;
    hideAuthModal();
    loadAdminUsers();
}

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
    setupAuthEventListeners();
    const isAuthenticated = await checkAuth();
    if (isAuthenticated) {
        loadAdminUsers();
    }
});

function setupAuthEventListeners() {
    // Admin login form
    document.getElementById('adminLoginForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('adminLoginUsername').value;
        const password = document.getElementById('adminLoginPassword').value;
        const errorDiv = document.getElementById('adminLoginError');
        
        try {
            const response = await fetch(`${API_BASE}/auth/admin/login/`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            const data = await response.json();
            if (response.ok) {
                errorDiv.textContent = '';
                errorDiv.style.display = 'none';
                setAuthToken(data.token, data);
            } else {
                errorDiv.textContent = data.error || 'Login failed';
                errorDiv.style.display = 'block';
            }
        } catch (error) {
            errorDiv.textContent = 'Network error. Please try again.';
            errorDiv.style.display = 'block';
        }
    });

    // Admin logout
    document.getElementById('adminLogoutBtn').addEventListener('click', async () => {
        try {
            await fetch(`${API_BASE}/auth/logout/`, {
                method: 'POST',
                headers: getAuthHeaders()
            });
        } catch (error) {
            console.error('Logout error:', error);
        }
        localStorage.removeItem('authToken');
        authToken = null;
        currentUser = null;
        showAuthModal();
    });

    // Back to chats button
    document.getElementById('backToChatsBtn').addEventListener('click', () => {
        document.getElementById('chatMessagesSection').style.display = 'none';
        document.getElementById('userChatsSection').style.display = 'block';
    });
}

// Admin Panel Functions
async function loadAdminUsers() {
    try {
        const response = await fetch(`${API_BASE}/auth/admin/users/`, {
            headers: getAuthHeaders()
        });
        if (!response.ok) {
            if (response.status === 403) {
                alert('You do not have admin access');
                showAuthModal();
                return;
            }
            throw new Error('Failed to load users');
        }
        const users = await response.json();
        renderAdminUsers(users);
    } catch (error) {
        console.error('Error loading admin users:', error);
        alert('Failed to load users');
    }
}

function renderAdminUsers(users) {
    const container = document.getElementById('adminUsersList');
    container.innerHTML = '';
    
    if (users.length === 0) {
        container.innerHTML = '<p>No users found</p>';
        return;
    }
    
    users.forEach(user => {
        const userDiv = document.createElement('div');
        userDiv.className = 'admin-item';
        userDiv.innerHTML = `
            <div class="admin-item-info">
                <strong>${user.username}</strong> (${user.email || 'No email'})
                <div class="admin-item-meta">
                    Chats: ${user.chat_count} | Documents: ${user.document_count} | Joined: ${new Date(user.date_joined).toLocaleDateString()}
                </div>
            </div>
            <div class="admin-item-actions">
                <button class="admin-action-btn" onclick="viewUserChats(${user.id}, '${user.username}')">View Chats</button>
                <button class="admin-action-btn admin-delete-btn" onclick="deleteUser(${user.id}, '${user.username}')">Delete User</button>
            </div>
        `;
        container.appendChild(userDiv);
    });
}

let currentViewingUserId = null;
let currentViewingUsername = null;

async function viewUserChats(userId, username) {
    currentViewingUserId = userId;
    currentViewingUsername = username;
    try {
        const response = await fetch(`${API_BASE}/auth/admin/users/${userId}/chats/`, {
            headers: getAuthHeaders()
        });
        if (!response.ok) {
            throw new Error('Failed to load chats');
        }
        const data = await response.json();
        renderUserChats(data, username);
    } catch (error) {
        console.error('Error loading user chats:', error);
        alert('Failed to load chats');
    }
}

function renderUserChats(data, username) {
    const section = document.getElementById('userChatsSection');
    const title = document.getElementById('userChatsTitle');
    const container = document.getElementById('adminUserChatsList');
    
    title.textContent = `Chats for ${username}`;
    section.style.display = 'block';
    container.innerHTML = '';
    
    if (data.chats.length === 0) {
        container.innerHTML = '<p>No chats found for this user</p>';
        return;
    }
    
    data.chats.forEach(chat => {
        const chatDiv = document.createElement('div');
        chatDiv.className = 'admin-item';
        chatDiv.innerHTML = `
            <div class="admin-item-info">
                <strong>${chat.title}</strong>
                <div class="admin-item-meta">
                    Messages: ${chat.message_count} | Updated: ${new Date(chat.updated_at).toLocaleString()}
                </div>
            </div>
            <div class="admin-item-actions">
                <button class="admin-action-btn" onclick="viewChatMessages(${chat.id}, '${chat.title.replace(/'/g, "\\'")}')">View Messages</button>
                <button class="admin-action-btn admin-delete-btn" onclick="deleteChat(${chat.id})">Delete Chat</button>
            </div>
        `;
        container.appendChild(chatDiv);
    });
    
    // Scroll to chats section
    section.scrollIntoView({ behavior: 'smooth' });
}

async function deleteChat(chatId) {
    if (!confirm('Are you sure you want to delete this chat? This action cannot be undone.')) {
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/auth/admin/chats/${chatId}/`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        if (!response.ok) {
            throw new Error('Failed to delete chat');
        }
        alert('Chat deleted successfully');
        // Hide messages section if it was showing this chat's messages
        document.getElementById('chatMessagesSection').style.display = 'none';
        // Reload the user's chats if we're viewing a user's chats
        if (currentViewingUserId && currentViewingUsername) {
            await viewUserChats(currentViewingUserId, currentViewingUsername);
        }
    } catch (error) {
        console.error('Error deleting chat:', error);
        alert('Failed to delete chat');
    }
}

async function deleteUser(userId, username) {
    if (!confirm(`Are you sure you want to delete user "${username}" and ALL their data (chats, messages, documents)? This action cannot be undone.`)) {
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/auth/admin/users/${userId}/`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to delete user');
        }
        alert('User and all associated data deleted successfully');
        loadAdminUsers();
        // Hide user chats section if it was showing this user's chats
        document.getElementById('userChatsSection').style.display = 'none';
        document.getElementById('chatMessagesSection').style.display = 'none';
    } catch (error) {
        console.error('Error deleting user:', error);
        alert(error.message || 'Failed to delete user');
    }
}

async function viewChatMessages(chatId, chatTitle) {
    try {
        const response = await fetch(`${API_BASE}/auth/admin/chats/${chatId}/messages/`, {
            headers: getAuthHeaders()
        });
        if (!response.ok) {
            throw new Error('Failed to load messages');
        }
        const data = await response.json();
        renderChatMessages(data, chatTitle);
    } catch (error) {
        console.error('Error loading chat messages:', error);
        alert('Failed to load messages');
    }
}

function renderChatMessages(data, chatTitle) {
    const section = document.getElementById('chatMessagesSection');
    const title = document.getElementById('chatMessagesTitle');
    const container = document.getElementById('adminChatMessagesList');
    
    title.textContent = `Messages: ${chatTitle}`;
    section.style.display = 'block';
    document.getElementById('userChatsSection').style.display = 'none';
    container.innerHTML = '';
    
    if (!data.messages || data.messages.length === 0) {
        container.innerHTML = '<p>No messages found in this chat</p>';
        section.scrollIntoView({ behavior: 'smooth' });
        return;
    }
    
    // Add chat info
    const chatInfo = document.createElement('div');
    chatInfo.className = 'admin-chat-info';
    chatInfo.innerHTML = `
        <div><strong>Chat ID:</strong> ${data.chat.id}</div>
        <div><strong>User:</strong> ${data.chat.user}</div>
        <div><strong>Created:</strong> ${new Date(data.chat.created_at).toLocaleString()}</div>
        <div><strong>Last Updated:</strong> ${new Date(data.chat.updated_at).toLocaleString()}</div>
    `;
    container.appendChild(chatInfo);
    
    // Add messages
    data.messages.forEach(msg => {
        const messageDiv = document.createElement('div');
        messageDiv.className = `admin-message admin-message-${msg.role}`;
        const roleLabel = msg.role === 'user' ? 'User' : msg.role === 'assistant' ? 'AI Assistant' : 'System';
        messageDiv.innerHTML = `
            <div class="admin-message-header">
                <strong>${roleLabel}</strong>
                <span class="admin-message-time">${new Date(msg.created_at).toLocaleString()}</span>
            </div>
            <div class="admin-message-content">${escapeHtml(msg.content).replace(/\n/g, '<br>')}</div>
        `;
        container.appendChild(messageDiv);
    });
    
    // Scroll to messages section
    section.scrollIntoView({ behavior: 'smooth' });
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

