// ==========================================
// تكوين التطبيق والمتغيرات العامة
// ==========================================

const CONFIG = {
    API_URL: 'http://localhost:3000/chat',
    MAX_CHARS: 2000,
    STORAGE_KEYS: {
        THEME: 'chatbot-theme',
        CONVERSATIONS: 'chatbot-conversations',
        CURRENT_CHAT: 'chatbot-current-chat',
        SETTINGS: 'chatbot-settings'
    }
};

// ==========================================
// حالة التطبيق
// ==========================================

let state = {
    currentMessages: [],
    isTyping: false,
    settings: {
        model: 'gpt-3.5-turbo',
        temperature: 0.7
    }
};

// ==========================================
// عناصر DOM
// ==========================================

const elements = {
    // Messages
    messagesContainer: document.getElementById('messages'),
    userInput: document.getElementById('user-input'),
    sendBtn: document.getElementById('send-btn'),
    charCounter: document.getElementById('char-counter'),
    welcomeScreen: document.getElementById('welcome-screen'),

    // Actions
    clearChatBtn: document.getElementById('clear-chat-btn'),
    saveChatBtn: document.getElementById('save-chat-btn'),
    exportChatBtn: document.getElementById('export-chat-btn'),
    newChatBtn: document.getElementById('new-chat-btn'),

    // Theme & Settings
    themeToggle: document.getElementById('theme-toggle'),
    settingsBtn: document.getElementById('settings-btn'),
    settingsModal: document.getElementById('settings-modal'),
    closeSettings: document.getElementById('close-settings'),

    // Settings Inputs
    modelSelect: document.getElementById('model-select'),
    temperatureSlider: document.getElementById('temperature-slider'),
    temperatureValue: document.getElementById('temperature-value'),

    // Sidebar
    sidebar: document.getElementById('sidebar'),
    savedChats: document.getElementById('saved-chats')
};

// ==========================================
// التهيئة عند تحميل الصفحة
// ==========================================

document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
    attachEventListeners();
    loadSettings();
    loadSavedChats();
});

function initializeApp() {
    // تحميل الثيم المحفوظ
    const savedTheme = localStorage.getItem(CONFIG.STORAGE_KEYS.THEME) || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);

    // تحميل المحادثة الحالية
    const currentChat = localStorage.getItem(CONFIG.STORAGE_KEYS.CURRENT_CHAT);
    if (currentChat) {
        state.currentMessages = JSON.parse(currentChat);
        renderMessages();
        hideWelcomeScreen();
    }
}

// ==========================================
// ربط الأحداث
// ==========================================

function attachEventListeners() {
    // إرسال الرسالة
    elements.sendBtn.addEventListener('click', sendMessage);
    elements.userInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });

    // عداد الأحرف
    elements.userInput.addEventListener('input', updateCharCounter);

    // الإجراءات
    elements.clearChatBtn.addEventListener('click', clearChat);
    elements.saveChatBtn.addEventListener('click', saveChat);
    elements.exportChatBtn.addEventListener('click', exportChat);
    elements.newChatBtn.addEventListener('click', newChat);

    // الثيم
    elements.themeToggle.addEventListener('click', toggleTheme);

    // الإعدادات
    elements.settingsBtn.addEventListener('click', () => openModal(elements.settingsModal));
    elements.closeSettings.addEventListener('click', () => closeModal(elements.settingsModal));

    // إعدادات النموذج
    elements.modelSelect.addEventListener('change', (e) => {
        state.settings.model = e.target.value;
        saveSettings();
    });

    elements.temperatureSlider.addEventListener('input', (e) => {
        const value = e.target.value / 100;
        state.settings.temperature = value;
        elements.temperatureValue.textContent = value.toFixed(1);
        saveSettings();
    });

    // الاقتراحات
    document.querySelectorAll('.suggestion-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const text = btn.getAttribute('data-text');
            elements.userInput.value = text;
            sendMessage();
        });
    });

    // إغلاق Modal عند النقر خارجه
    elements.settingsModal.addEventListener('click', (e) => {
        if (e.target === elements.settingsModal) {
            closeModal(elements.settingsModal);
        }
    });
}

// ==========================================
// وظائف إرسال واستقبال الرسائل
// ==========================================

async function sendMessage() {
    const userText = elements.userInput.value.trim();

    if (!userText || state.isTyping) return;

    // إخفاء شاشة الترحيب
    hideWelcomeScreen();

    // إضافة رسالة المستخدم
    addMessage(userText, 'user');
    elements.userInput.value = '';
    updateCharCounter();

    // عرض مؤشر الكتابة
    showTypingIndicator();

    try {
        // إرسال الطلب إلى الخادم مع سياق المحادثة
        const response = await fetch(CONFIG.API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                messages: state.currentMessages.map(msg => ({
                    role: msg.role,
                    content: msg.content
                }))
            })
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'حدث خطأ في الاتصال');
        }

        const data = await response.json();

        // إزالة مؤشر الكتابة
        hideTypingIndicator();

        // إضافة رد البوت
        if (data.choices && data.choices[0] && data.choices[0].message) {
            addMessage(data.choices[0].message.content, 'bot');
        } else {
            addMessage('عذراً، لم أتمكن من الحصول على رد مناسب.', 'bot');
        }

    } catch (error) {
        hideTypingIndicator();
        addMessage(`خطأ: ${error.message}`, 'bot');
        console.error('Error:', error);
    }
}

function addMessage(text, sender) {
    const timestamp = new Date().toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit'
    });

    const message = {
        role: sender === 'user' ? 'user' : 'assistant',
        content: text,
        timestamp: timestamp
    };

    state.currentMessages.push(message);

    // حفظ المحادثة الحالية
    localStorage.setItem(CONFIG.STORAGE_KEYS.CURRENT_CHAT, JSON.stringify(state.currentMessages));

    renderMessage(message, sender);
    scrollToBottom();
}

function renderMessage(message, sender) {
    const msgDiv = document.createElement('div');
    msgDiv.className = `msg ${sender}`;

    msgDiv.innerHTML = `
        <div class="msg-content">
            <div class="msg-text">${escapeHtml(message.content)}</div>
            <span class="msg-time">${message.timestamp}</span>
            <div class="msg-actions">
                <button class="msg-action-btn" onclick="copyMessage(this)" title="نسخ">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                    </svg>
                </button>
            </div>
        </div>
    `;

    elements.messagesContainer.appendChild(msgDiv);
}

function renderMessages() {
    elements.messagesContainer.innerHTML = '';
    state.currentMessages.forEach(msg => {
        const sender = msg.role === 'user' ? 'user' : 'bot';
        renderMessage(msg, sender);
    });
    scrollToBottom();
}

function showTypingIndicator() {
    state.isTyping = true;
    elements.sendBtn.disabled = true;

    const typingDiv = document.createElement('div');
    typingDiv.className = 'msg bot';
    typingDiv.id = 'typing-indicator';
    typingDiv.innerHTML = `
        <div class="msg-content">
            <div class="typing-indicator">
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
            </div>
        </div>
    `;

    elements.messagesContainer.appendChild(typingDiv);
    scrollToBottom();
}

function hideTypingIndicator() {
    state.isTyping = false;
    elements.sendBtn.disabled = false;

    const typingIndicator = document.getElementById('typing-indicator');
    if (typingIndicator) {
        typingIndicator.remove();
    }
}

// ==========================================
// وظائف إدارة المحادثات
// ==========================================

function clearChat() {
    if (state.currentMessages.length === 0) return;

    if (confirm('هل أنت متأكد من مسح المحادثة الحالية؟')) {
        state.currentMessages = [];
        elements.messagesContainer.innerHTML = '';
        localStorage.removeItem(CONFIG.STORAGE_KEYS.CURRENT_CHAT);
        showWelcomeScreen();
    }
}

function newChat() {
    if (state.currentMessages.length > 0) {
        if (confirm('هل تريد بدء محادثة جديدة؟ (لن يتم حفظ المحادثة الحالية)')) {
            clearChat();
        }
    }
}

function saveChat() {
    if (state.currentMessages.length === 0) {
        alert('لا توجد رسائل لحفظها!');
        return;
    }

    const chatName = prompt('أدخل اسماً للمحادثة:');
    if (!chatName) return;

    const conversations = JSON.parse(localStorage.getItem(CONFIG.STORAGE_KEYS.CONVERSATIONS) || '[]');

    const newConversation = {
        id: Date.now(),
        name: chatName,
        messages: state.currentMessages,
        date: new Date().toLocaleDateString('ar-EG')
    };

    conversations.push(newConversation);
    localStorage.setItem(CONFIG.STORAGE_KEYS.CONVERSATIONS, JSON.stringify(conversations));

    loadSavedChats();
    alert('تم حفظ المحادثة بنجاح!');
}

function loadSavedChats() {
    const conversations = JSON.parse(localStorage.getItem(CONFIG.STORAGE_KEYS.CONVERSATIONS) || '[]');

    if (conversations.length === 0) {
        elements.savedChats.innerHTML = '<p class="no-chats">لا توجد محادثات محفوظة</p>';
        return;
    }

    elements.savedChats.innerHTML = '';

    conversations.reverse().forEach(conv => {
        const chatItem = document.createElement('div');
        chatItem.className = 'chat-item';
        chatItem.innerHTML = `
            <div class="chat-item-title">${escapeHtml(conv.name)}</div>
            <div class="chat-item-date">${conv.date}</div>
        `;

        chatItem.addEventListener('click', () => loadConversation(conv.id));
        elements.savedChats.appendChild(chatItem);
    });
}

function loadConversation(id) {
    const conversations = JSON.parse(localStorage.getItem(CONFIG.STORAGE_KEYS.CONVERSATIONS) || '[]');
    const conversation = conversations.find(c => c.id === id);

    if (conversation) {
        state.currentMessages = conversation.messages;
        renderMessages();
        hideWelcomeScreen();
        localStorage.setItem(CONFIG.STORAGE_KEYS.CURRENT_CHAT, JSON.stringify(state.currentMessages));
    }
}

function exportChat() {
    if (state.currentMessages.length === 0) {
        alert('لا توجد رسائل لتصديرها!');
        return;
    }

    let content = 'محادثة بوت الدردشة الذكي\n';
    content += '='.repeat(50) + '\n\n';

    state.currentMessages.forEach(msg => {
        const sender = msg.role === 'user' ? 'أنت' : 'البوت';
        content += `[${msg.timestamp}] ${sender}:\n${msg.content}\n\n`;
    });

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chat-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
}

// ==========================================
// وظائف الثيم والإعدادات
// ==========================================

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';

    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem(CONFIG.STORAGE_KEYS.THEME, newTheme);
}

function loadSettings() {
    const savedSettings = localStorage.getItem(CONFIG.STORAGE_KEYS.SETTINGS);

    if (savedSettings) {
        state.settings = JSON.parse(savedSettings);
        elements.modelSelect.value = state.settings.model;
        elements.temperatureSlider.value = state.settings.temperature * 100;
        elements.temperatureValue.textContent = state.settings.temperature.toFixed(1);
    }
}

function saveSettings() {
    localStorage.setItem(CONFIG.STORAGE_KEYS.SETTINGS, JSON.stringify(state.settings));
}

// ==========================================
// وظائف مساعدة
// ==========================================

function updateCharCounter() {
    const length = elements.userInput.value.length;
    elements.charCounter.textContent = `${length} / ${CONFIG.MAX_CHARS}`;

    if (length > CONFIG.MAX_CHARS) {
        elements.charCounter.style.color = '#ef4444';
        elements.sendBtn.disabled = true;
    } else {
        elements.charCounter.style.color = '';
        elements.sendBtn.disabled = false;
    }

    // تعديل ارتفاع textarea تلقائياً
    elements.userInput.style.height = 'auto';
    elements.userInput.style.height = elements.userInput.scrollHeight + 'px';
}

function scrollToBottom() {
    const container = elements.messagesContainer.parentElement;
    container.scrollTop = container.scrollHeight;
}

function hideWelcomeScreen() {
    elements.welcomeScreen.classList.add('hidden');
}

function showWelcomeScreen() {
    elements.welcomeScreen.classList.remove('hidden');
}

function openModal(modal) {
    modal.classList.add('active');
}

function closeModal(modal) {
    modal.classList.remove('active');
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// وظيفة عامة لنسخ الرسالة
function copyMessage(button) {
    const msgText = button.closest('.msg-content').querySelector('.msg-text').textContent;
    navigator.clipboard.writeText(msgText).then(() => {
        const originalHTML = button.innerHTML;
        button.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"><polyline points="20 6 9 17 4 12"/></svg>';
        setTimeout(() => {
            button.innerHTML = originalHTML;
        }, 1500);
    });
}
