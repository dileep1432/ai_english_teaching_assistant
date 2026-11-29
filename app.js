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

const avatars = {
  Emma: {
    accent: "American · Friendly & relaxed",
    image: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=960&h=1120&q=90",
    smallImage: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=100&h=100&q=85",
  },
  Daniel: {
    accent: "British · Calm & professional",
    image: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=960&h=1120&q=90",
    smallImage: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=100&h=100&q=85",
  },
  Maya: {
    accent: "Indian · Energetic & friendly",
    image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=960&h=1120&q=90",
    smallImage: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&h=100&q=85",
  },
};

let selectedAvatar = "Emma";
let sessionSeconds = 0;
let sessionTimer;
let selectedTopic = "Free conversation";
let selectedPractice = "";
let isMuted = false;

function showPage(name) {
  const pageName = name === "conversation" ? "conversation" : name;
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
  document.querySelector(".portrait-caption small").textContent = "Here whenever you’re ready";
}

function startConversation(topic = selectedTopic) {
  selectedTopic = topic || "Free conversation";
  document.querySelector(".topic-name").textContent = selectedTopic;
  showPage("conversation");
  sessionSeconds = 0;
  updateClock();
  window.clearInterval(sessionTimer);
  sessionTimer = window.setInterval(() => {
    sessionSeconds += 1;
    updateClock();
  }, 1000);
  conversationPage.classList.remove("is-listening", "is-speaking");
  setMicState(false);
  statusText.textContent = "Ready when you are";
}

function updateClock() {
  const minutes = Math.floor(sessionSeconds / 60).toString().padStart(2, "0");
  const seconds = (sessionSeconds % 60).toString().padStart(2, "0");
  document.querySelector(".session-clock").textContent = `${minutes}:${seconds}`;
}

function endConversation() {
  window.clearInterval(sessionTimer);
  setMicState(false);
  conversationPage.classList.remove("is-listening", "is-speaking");
  showPage("home");
}

function setMicState(listening) {
  micButton.setAttribute("aria-pressed", String(listening));
  micButton.setAttribute("aria-label", listening ? "Stop listening" : "Start speaking");
  micHint.textContent = listening ? "Listening..." : "Tap to speak";
  statusText.textContent = listening ? "Listening..." : "Ready when you are";
  conversationPage.classList.toggle("is-listening", listening);
  conversationPage.classList.remove("is-speaking");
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
  button.addEventListener("click", () => setMicState(micButton.getAttribute("aria-pressed") !== "true"));
});

document.querySelectorAll('[data-toggle="corrections"]').forEach((button) => button.addEventListener("click", toggleCorrections));

document.querySelector('[data-toggle="captions"]').addEventListener("click", (event) => {
  const button = event.currentTarget;
  const enabled = button.getAttribute("aria-pressed") !== "true";
  button.setAttribute("aria-pressed", String(enabled));
  const caption = document.querySelector(".caption-line");
  caption.hidden = !enabled;
  caption.textContent = enabled ? "Take your time. There’s no perfect way to say it." : "";
});

document.querySelector('[data-toggle="mute"]').addEventListener("click", (event) => {
  isMuted = !isMuted;
  event.currentTarget.setAttribute("aria-pressed", String(isMuted));
  event.currentTarget.setAttribute("aria-label", isMuted ? "Unmute conversation partner" : "Mute conversation partner");
  event.currentTarget.querySelector("span").textContent = isMuted ? "Unmute" : "Mute";
  statusText.textContent = isMuted ? "Your partner is muted" : (micButton.getAttribute("aria-pressed") === "true" ? "Listening..." : "Ready when you are");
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
