// Group Chat Web App using Vanilla JavaScript (no JSX or React)
// This code assumes you're using a modern bundler like Vite or Webpack to handle ES modules and Firebase SDK

import { initializeApp } from 'firebase/app';
import {
    getAuth,
    onAuthStateChanged,
    signInAnonymously,
    signInWithCustomToken
} from 'firebase/auth';
import {
    getFirestore,
    collection,
    addDoc,
    query,
    onSnapshot,
    orderBy,
    serverTimestamp
} from 'firebase/firestore';

let appId = typeof __app_id !== 'undefined' ? __app_id : 'default-chat-app';
let auth = null;
let db = null;
let user = null;

let messages = [];
let isSending = false;

// DOM Elements
const messageList = document.getElementById('messages');
const messageInput = document.getElementById('message-input');
const messageForm = document.getElementById('message-form');
const userDisplay = document.getElementById('user-display');
const errorDisplay = document.getElementById('error-display');
const loadingDisplay = document.getElementById('loading');

// Init Firebase
async function initFirebase() {
    try {
        const config = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : {};
        const app = initializeApp(config);
        auth = getAuth(app);
        db = getFirestore(app);

        onAuthStateChanged(auth, async (currentUser) => {
            if (currentUser) {
                user = currentUser;
                updateUserDisplay();
                listenForMessages();
                loadingDisplay.style.display = 'none';
            } else {
                if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
                    await signInWithCustomToken(auth, __initial_auth_token);
                } else {
                    await signInAnonymously(auth);
                }
            }
        });
    } catch (err) {
        console.error('Firebase init error', err);
        showError('Could not connect to chat. Check connection.');
    }
}

// Update UI with user info
function updateUserDisplay() {
    if (userDisplay) {
        userDisplay.textContent = user.isAnonymous
            ? `Guest-${user.uid.substring(0, 5)}`
            : user.displayName || 'User';
    }
}

// Listen for new messages in Firestore
function listenForMessages() {
    const path = `artifacts/${appId}/public/data/messages`;
    const q = query(collection(db, path), orderBy('createdAt'));

    onSnapshot(q, (snapshot) => {
        messages = [];
        snapshot.forEach((doc) => {
            messages.push({ id: doc.id, ...doc.data() });
        });
        renderMessages();
    }, (err) => {
        console.error('Listen error', err);
        showError('Failed to load messages.');
    });
}

// Render all messages in the DOM
function renderMessages() {
    messageList.innerHTML = '';
    messages.forEach((msg) => {
        const isCurrentUser = msg.uid === user?.uid;
        const wrapper = document.createElement('div');
        wrapper.className = `message ${isCurrentUser ? 'sent' : 'received'}`;

        const name = document.createElement('div');
        name.className = 'name';
        name.textContent = msg.displayName;

        const text = document.createElement('div');
        text.className = 'text';
        text.textContent = msg.text;

        const time = document.createElement('div');
        time.className = 'time';
        time.textContent = msg.createdAt?.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) || '';

        wrapper.appendChild(name);
        wrapper.appendChild(text);
        wrapper.appendChild(time);
        messageList.appendChild(wrapper);
    });
    messageList.scrollTop = messageList.scrollHeight;
}

// Handle sending message
async function handleSendMessage(e) {
    e.preventDefault();
    const text = messageInput.value.trim();
    if (!text || !db || !user || isSending) return;

    const path = `artifacts/${appId}/public/data/messages`;
    isSending = true;
    hideError();

    try {
        await addDoc(collection(db, path), {
            text,
            createdAt: serverTimestamp(),
            uid: user.uid,
            displayName: user.isAnonymous ? `Guest-${user.uid.substring(0, 5)}` : user.displayName || 'User'
        });
        messageInput.value = '';
    } catch (err) {
        console.error('Send error', err);
        showError('Message failed to send.');
    } finally {
        isSending = false;
    }
}

function showError(msg) {
    if (errorDisplay) {
        errorDisplay.textContent = msg;
        errorDisplay.style.display = 'block';
    }
}

function hideError() {
    if (errorDisplay) {
        errorDisplay.textContent = '';
        errorDisplay.style.display = 'none';
    }
}

// Bind form
if (messageForm) {
    messageForm.addEventListener('submit', handleSendMessage);
}

// Start app
initFirebase();

