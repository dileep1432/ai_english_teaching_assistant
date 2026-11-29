const pages = [...document.querySelectorAll(".page")];
const navLinks = [...document.querySelectorAll("[data-page-link]")];
const avatarOptions = [...document.querySelectorAll(".avatar-option")];
const conversationPage = document.querySelector("#page-conversation");
const statusText = document.querySelector(".conversation-status");
const micButton = document.querySelector('[data-toggle="mic"]');
const micHint = document.querySelector(".mic-hint");
const correctionPanel = document.querySelector(".correction-panel");
const panelBackdrop = document.querySelector(".panel-backdrop");
const topicDialog = document.querySelector("#topic-dialog");
const roleplayDialog = document.querySelector("#roleplay-dialog");
const transcript = document.querySelector("#conversation-transcript");
const messageForm = document.querySelector("#message-form");
const messageInput = document.querySelector("#message-input");
const localStatus = document.querySelector(".local-status");
const captionLine = document.querySelector(".caption-line");
const API_BASE = "http://127.0.0.1:3210/api";

const avatars = {
  Emma: {
    id: "emma",
    accent: "American English",
    locale: "en-US",
    personality: "friendly and relaxed",
    greeting: "Hi, I’m Emma. I’m glad you’re here. What would you like to talk about?",
    image: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=960&h=1120&q=90",
  },
  Daniel: {
    id: "daniel",
    accent: "British English",
    locale: "en-GB",
    personality: "calm and professional",
    greeting: "Hello, I’m Daniel. It’s lovely to meet you. What would you like to talk about?",
    image: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=960&h=1120&q=90",
  },
  Maya: {
    id: "maya",
    accent: "Indian English",
    locale: "en-IN",
    personality: "energetic and friendly",
    greeting: "Hi, I’m Maya. It’s great to meet you. What’s something you’ve enjoyed recently?",
    image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=960&h=1120&q=90",
  },
  Sofia: {
    id: "sofia",
    accent: "British English",
    locale: "en-GB",
    personality: "thoughtful and warm",
    greeting: "Hello, I’m Sofia. Let’s have a relaxed chat. What’s been on your mind today?",
    image: "https://images.unsplash.com/photo-1488426862026-3ee34a7d66df?auto=format&fit=crop&w=960&h=1120&q=90",
  },
  Priya: {
    id: "priya",
    accent: "Indian English",
    locale: "en-IN",
    personality: "calm and curious",
    greeting: "Hi, I’m Priya. I’d love to hear about your day. What have you been up to?",
    image: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=960&h=1120&q=90",
  },
  Olivia: {
    id: "olivia",
    accent: "American English",
    locale: "en-US",
    personality: "bright and easygoing",
    greeting: "Hey, I’m Olivia. We can talk about anything you like. What’s something you enjoy doing?",
    image: "https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?auto=format&fit=crop&w=960&h=1120&q=90",
  },
  Aisha: {
    id: "aisha",
    accent: "American English",
    locale: "en-US",
    personality: "patient and encouraging",
    greeting: "Hi, I’m Aisha. Take your time and speak comfortably. How has your week been?",
    image: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=960&h=1120&q=90",
  },
};

let selectedAvatar = "Emma";
let sessionSeconds = 0;
let sessionTimer;
let selectedTopic = "Free conversation";
let selectedPractice = "";
let isMuted = false;
let conversationMessages = [];
let activeRecognition;
let activeRequestController;
let requestInFlight = false;

function showPage(name) {
  const pageName = name === "conversation" ? "conversation" : name;
  if (name !== "conversation" && conversationPage.classList.contains("active")) {
    if (activeRecognition) activeRecognition.stop();
    window.speechSynthesis?.cancel();
    activeRequestController?.abort();
    activeRequestController = null;
    requestInFlight = false;
    messageInput.disabled = false;
    messageForm.querySelector("button[type='submit']").disabled = false;
    window.clearInterval(sessionTimer);
    conversationPage.classList.remove("is-listening", "is-speaking", "is-thinking");
  }
  pages.forEach((page) => page.classList.toggle("active", page.id === `page-${pageName}`));
  navLinks.forEach((link) => {
    const active = link.dataset.pageLink === (name === "practice" || name === "roleplay" || name === "progress" ? name : "home");
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  document.body.classList.toggle("in-conversation", name === "conversation");
  if (name !== "conversation") closeCorrections();
}

function setAvatar(name) {
  const avatar = avatars[name];
  if (!avatar) return;
  selectedAvatar = name;
  avatarOptions.forEach((option) => {
    const selected = option.dataset.avatar === name;
    option.classList.toggle("selected", selected);
    option.setAttribute("aria-pressed", String(selected));
  });
  document.querySelectorAll(".main-avatar-image").forEach((image) => {
    image.src = avatar.image;
    image.alt = image.closest(".hero-portrait") ? `${name}, your English conversation partner` : "";
  });
  document.querySelector(".portrait-name").textContent = name;
  document.querySelector(".portrait-caption small").textContent = avatar.accent;
  document.querySelector(".conversation-assistant-name").textContent = name;
  document.querySelector(".conversation-assistant-accent").textContent = avatar.accent;
}

function startConversation(topic = selectedTopic) {
  selectedTopic = topic || "Free conversation";
  activeRequestController?.abort();
  activeRequestController = null;
  if (activeRecognition) activeRecognition.stop();
  window.speechSynthesis?.cancel();
  document.querySelector(".topic-name").textContent = selectedTopic;
  showPage("conversation");
  sessionSeconds = 0;
  conversationMessages = [];
  requestInFlight = false;
  transcript.replaceChildren();
  captionLine.hidden = true;
  setAvatar(selectedAvatar);
  updateClock();
  window.clearInterval(sessionTimer);
  sessionTimer = window.setInterval(() => {
    sessionSeconds += 1;
    updateClock();
  }, 1000);
  conversationPage.classList.remove("is-listening", "is-speaking", "is-thinking");
  setMicState(false);
  isMuted = false;
  const muteButton = document.querySelector('[data-toggle="mute"]');
  muteButton.setAttribute("aria-pressed", "false");
  muteButton.setAttribute("aria-label", "Mute conversation partner");
  muteButton.querySelector("span").textContent = "Mute";
  localStatus.classList.remove("error");
  localStatus.textContent = "Connecting to your local Ollama model...";
  appendMessage("assistant", avatars[selectedAvatar].greeting);
  conversationMessages.push({ role: "assistant", content: avatars[selectedAvatar].greeting });
  speakText(avatars[selectedAvatar].greeting);
  checkLocalBackend();
}

function updateClock() {
  const minutes = Math.floor(sessionSeconds / 60).toString().padStart(2, "0");
  const seconds = (sessionSeconds % 60).toString().padStart(2, "0");
  document.querySelector(".session-clock").textContent = `${minutes}:${seconds}`;
}

function endConversation() {
  if (activeRecognition) {
    activeRecognition.stop();
    activeRecognition = null;
  }
  window.speechSynthesis?.cancel();
  activeRequestController?.abort();
  activeRequestController = null;
  requestInFlight = false;
  messageInput.disabled = false;
  messageForm.querySelector("button[type='submit']").disabled = false;
  window.clearInterval(sessionTimer);
  setMicState(false);
  conversationPage.classList.remove("is-listening", "is-speaking", "is-thinking");
  showPage("home");
}

function setMicState(listening, message) {
  micButton.setAttribute("aria-pressed", String(listening));
  micButton.setAttribute("aria-label", listening ? "Stop listening" : "Start speaking");
  micHint.textContent = listening ? "Listening..." : "Speak or type";
  statusText.textContent = message || (listening ? "Listening..." : "Ready when you are");
  conversationPage.classList.toggle("is-listening", listening);
  conversationPage.classList.remove("is-speaking");
}

function appendMessage(role, text) {
  const emptyMessage = transcript.querySelector(".transcript-empty");
  if (emptyMessage) emptyMessage.remove();
  const message = document.createElement("p");
  message.className = `transcript-message${role === "user" ? " user" : ""}`;
  message.textContent = text;
  transcript.append(message);
  transcript.scrollTop = transcript.scrollHeight;
}

async function checkLocalBackend() {
  try {
    const response = await fetch(`${API_BASE}/health`, { signal: AbortSignal.timeout(5000) });
    const result = await response.json();
    if (!response.ok || !result.ready) throw new Error(result.error || "Ollama is not ready.");
    localStatus.classList.remove("error");
    localStatus.textContent = `Local AI ready · ${result.model}`;
  } catch (error) {
    localStatus.classList.add("error");
    localStatus.textContent = "Local AI is offline. Start the local assistant server to continue.";
  }
}

async function sendUserMessage(rawText) {
  const text = rawText.trim();
  if (!text || requestInFlight) return;
  requestInFlight = true;
  messageInput.disabled = true;
  messageForm.querySelector("button[type='submit']").disabled = true;
  const controller = new AbortController();
  activeRequestController = controller;
  appendMessage("user", text);
  conversationMessages.push({ role: "user", content: text });
  conversationPage.classList.remove("is-listening", "is-speaking");
  conversationPage.classList.add("is-thinking");
  statusText.textContent = `${selectedAvatar} is thinking...`;
  localStatus.classList.remove("error");
  localStatus.textContent = "Your message is being processed on this computer.";

  try {
    const response = await fetch(`${API_BASE}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        assistantId: avatars[selectedAvatar].id,
        topic: selectedTopic,
        messages: conversationMessages.slice(-16),
      }),
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(120000)]),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || `Local AI request failed (${response.status}).`);
    if (typeof result.reply !== "string" || !result.reply.trim()) throw new Error("The local AI returned an empty reply.");
    conversationMessages.push({ role: "assistant", content: result.reply });
    appendMessage("assistant", result.reply);
    captionLine.textContent = result.reply;
    if (!captionLine.hidden) captionLine.hidden = false;
    await speakText(result.reply);
  } catch (error) {
    if (error.name === "AbortError" && activeRequestController !== controller) return;
    const detail = error.name === "TimeoutError"
      ? "The local AI took too long to respond. Please try again."
      : error.message;
    localStatus.classList.add("error");
    localStatus.textContent = detail;
    statusText.textContent = "I couldn’t reach the local AI.";
    appendMessage("assistant", `Connection issue: ${detail}`);
  } finally {
    if (activeRequestController === controller) {
      activeRequestController = null;
      requestInFlight = false;
      messageInput.disabled = false;
      messageForm.querySelector("button[type='submit']").disabled = false;
      conversationPage.classList.remove("is-thinking");
      if (!conversationPage.classList.contains("is-speaking")) statusText.textContent = "Ready when you are";
      if (conversationPage.classList.contains("active")) messageInput.focus();
    }
  }
}

function chooseSpeechVoice(locale) {
  const voices = window.speechSynthesis.getVoices();
  const matchingAccent = voices.filter((voice) => voice.lang.toLowerCase().startsWith(locale.toLowerCase()));
  const feminineVoice = /female|woman|zira|aria|jenny|samantha|karen|moira|heera|priya|ava|sonia|hazel|susan|libby|natasha/i;
  return matchingAccent.find((voice) => feminineVoice.test(voice.name))
    || matchingAccent[0]
    || voices.find((voice) => feminineVoice.test(voice.name))
    || null;
}

function speakText(text) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    localStatus.classList.add("error");
    localStatus.textContent = "Spoken audio is not supported by this browser.";
    return Promise.resolve();
  }
  if (isMuted) return Promise.resolve();
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = avatars[selectedAvatar].locale;
  utterance.rate = 0.96;
  utterance.pitch = 1.04;
  utterance.voice = chooseSpeechVoice(utterance.lang);

  return new Promise((resolve) => {
    utterance.onstart = () => {
      conversationPage.classList.remove("is-listening", "is-thinking");
      conversationPage.classList.add("is-speaking");
      statusText.textContent = `${selectedAvatar} is speaking`;
    };
    utterance.onend = () => {
      conversationPage.classList.remove("is-speaking");
      statusText.textContent = "Ready when you are";
      resolve();
    };
    utterance.onerror = (event) => {
      conversationPage.classList.remove("is-speaking");
      if (event.error !== "canceled" && event.error !== "interrupted") {
        localStatus.classList.add("error");
        localStatus.textContent = `Speech playback failed: ${event.error}`;
      }
      resolve();
    };
    window.speechSynthesis.speak(utterance);
  });
}

function startListening() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition || !("processLocally" in SpeechRecognition.prototype)) {
    statusText.textContent = "On-device speech input is unavailable in this browser.";
    localStatus.classList.add("error");
    localStatus.textContent = "Type your message instead; audio is not sent to an online speech service.";
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.processLocally = true;
  recognition.lang = avatars[selectedAvatar].locale;
  recognition.interimResults = false;
  recognition.continuous = false;
  activeRecognition = recognition;

  recognition.onstart = () => setMicState(true);
  recognition.onresult = (event) => {
    const spokenText = event.results[0][0].transcript;
    if (spokenText) {
      messageInput.value = spokenText;
      sendUserMessage(spokenText);
      messageInput.value = "";
    }
  };
  recognition.onerror = (event) => {
    const messages = {
      "not-allowed": "Allow microphone access in your browser, then try again.",
      "language-not-supported": "This browser does not have the on-device language pack. Type your message instead.",
      "service-not-allowed": "On-device speech recognition is unavailable. Type your message instead.",
    };
    const message = messages[event.error] || `Speech recognition failed: ${event.error}`;
    localStatus.classList.add("error");
    localStatus.textContent = message;
    setMicState(false, "I couldn’t hear that.");
    activeRecognition = null;
  };
  recognition.onend = () => {
    if (activeRecognition === recognition) {
      activeRecognition = null;
      if (!requestInFlight) setMicState(false);
    }
  };
  try {
    recognition.start();
  } catch (error) {
    activeRecognition = null;
    statusText.textContent = "Speech input could not start.";
    localStatus.classList.add("error");
    localStatus.textContent = error.message;
  }
}

function toggleCorrections() {
  const opening = !correctionPanel.classList.contains("open");
  correctionPanel.classList.toggle("open", opening);
  panelBackdrop.classList.toggle("open", opening);
  correctionPanel.setAttribute("aria-hidden", String(!opening));
  document.querySelectorAll('[data-toggle="corrections"]').forEach((button) => {
    button.setAttribute("aria-pressed", String(opening));
  });
}

function closeCorrections() {
  correctionPanel.classList.remove("open");
  panelBackdrop.classList.remove("open");
  correctionPanel.setAttribute("aria-hidden", "true");
  document.querySelectorAll('[data-toggle="corrections"]').forEach((button) => button.setAttribute("aria-pressed", "false"));
}

avatarOptions.forEach((option) => option.addEventListener("click", () => setAvatar(option.dataset.avatar)));

navLinks.forEach((link) => link.addEventListener("click", (event) => {
  event.preventDefault();
  showPage(link.dataset.pageLink);
}));

document.querySelectorAll('[data-page-link="settings"]').forEach((link) => {
  link.addEventListener("click", () => showPage("settings"));
});

document.querySelectorAll("[data-start]").forEach((button) => {
  button.addEventListener("click", () => startConversation(selectedPractice || selectedTopic));
});

document.querySelectorAll("[data-end]").forEach((button) => button.addEventListener("click", endConversation));

document.querySelectorAll('[data-toggle="mic"]').forEach((button) => {
  button.addEventListener("click", () => {
    if (activeRecognition) {
      activeRecognition.stop();
      activeRecognition = null;
      setMicState(false);
    } else {
      startListening();
    }
  });
});

document.querySelectorAll('[data-toggle="corrections"]').forEach((button) => button.addEventListener("click", toggleCorrections));

document.querySelector('[data-toggle="captions"]').addEventListener("click", (event) => {
  const button = event.currentTarget;
  const enabled = button.getAttribute("aria-pressed") !== "true";
  button.setAttribute("aria-pressed", String(enabled));
  captionLine.hidden = !enabled;
  const lastAssistantMessage = [...conversationMessages].reverse().find((message) => message.role === "assistant");
  captionLine.textContent = enabled ? lastAssistantMessage?.content || "Your conversation captions will appear here." : "";
});

document.querySelector('[data-toggle="mute"]').addEventListener("click", (event) => {
  isMuted = !isMuted;
  if (isMuted) {
    window.speechSynthesis?.cancel();
    conversationPage.classList.remove("is-speaking");
  }
  event.currentTarget.setAttribute("aria-pressed", String(isMuted));
  event.currentTarget.setAttribute("aria-label", isMuted ? "Unmute conversation partner" : "Mute conversation partner");
  event.currentTarget.querySelector("span").textContent = isMuted ? "Unmute" : "Mute";
  statusText.textContent = isMuted ? "Your partner is muted" : "Ready when you are";
});

messageForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = messageInput.value;
  messageInput.value = "";
  sendUserMessage(text);
});

document.querySelectorAll("[data-dialog]").forEach((button) => {
  button.addEventListener("click", () => document.getElementById(button.dataset.dialog).showModal());
});

document.querySelectorAll("[data-topic]").forEach((button) => {
  button.addEventListener("click", () => {
    topicDialog.close();
    selectedPractice = "";
    startConversation(button.dataset.topic);
  });
});

document.querySelectorAll("[data-roleplay]").forEach((button) => {
  button.addEventListener("click", () => {
    if (roleplayDialog.open) roleplayDialog.close();
    selectedPractice = "";
    startConversation(`Roleplay · ${button.dataset.roleplay}`);
  });
});

document.querySelectorAll("[data-practice]").forEach((button) => {
  button.addEventListener("click", () => {
    selectedPractice = button.dataset.practice;
    document.querySelectorAll("[data-practice]").forEach((item) => item.classList.toggle("selected", item === button));
    startConversation(selectedPractice);
  });
});

document.querySelector("[data-pronunciation]").addEventListener("click", () => {
  document.querySelector(".pronunciation-note").textContent = "Pronunciation playback will be available in your conversation.";
});

document.querySelectorAll(".switch").forEach((button) => {
  button.addEventListener("click", () => {
    const enabled = button.getAttribute("aria-checked") !== "true";
    button.setAttribute("aria-checked", String(enabled));
    button.classList.toggle("is-on", enabled);
  });
});

document.querySelector("[data-theme]").addEventListener("click", (event) => {
  const dark = document.body.classList.toggle("dark-mode");
  event.currentTarget.innerHTML = `${dark ? "Dark" : "Light"} <span aria-hidden="true">⌄</span>`;
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && correctionPanel.classList.contains("open")) closeCorrections();
});
