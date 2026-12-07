(function () {
"use strict";

const FEED_URL = "https://www.tagesschau.de/export/podcast/hi/tagesschau-in-100-sekunden/";
const INTRO_SECONDS = 13;
const STORAGE_KEY = "tagesschau100";

const section = document.getElementById("player");
const settings = loadSettings();

function loadSettings() {
try {
return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
} catch (e) {
return {};
}
}

function saveSetting(key, value) {
settings[key] = value;
try {
localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
} catch (e) {
/* Speichern optional, z. B. bei Cookie-Bannern im Privatmodus */
}
}

// Zeit in der Zeitzone des Feeds anzeigen (aus dessen UTC-Offset),
// damit Besucher in anderen Zeitzonen dieselbe Uhrzeit sehen.
function formatPubTime(pubDate) {
const date = new Date(pubDate);
if (isNaN(date.getTime())) return null;
let h = date.getUTCHours();
let min = date.getUTCMinutes();
const offset = String(pubDate).match(/([+-])(\d{2})(\d{2})\s*$/);
if (offset) {
const sign = offset[1] === "-" ? -1 : 1;
const offsetMs = sign * ((+offset[2]) * 60 + (+offset[3])) * 60000;
const feedLocal = new Date(date.getTime() + offsetMs);
h = feedLocal.getUTCHours();
min = feedLocal.getUTCMinutes();
}
const pad = (n) => String(n).padStart(2, "0");
return pad(h) + ":" + pad(min);
}

function showStatus(message, isError) {
section.innerHTML = "";
const p = document.createElement("p");
p.className = "status" + (isError ? " error" : "");
p.textContent = message;
section.appendChild(p);
if (isError) {
const retry = document.createElement("button");
retry.type = "button";
retry.textContent = "Erneut versuchen";
retry.addEventListener("click", loadEpisode);
section.appendChild(retry);
}
}

function showEpisode(audioUrl, pubTime) {
const speed = Number(settings.speed) || 2;
const skipIntro = settings.skipIntro !== false;

section.innerHTML = `
<p class="episode-time">Beitrag von: ${pubTime} Uhr</p>
<audio controls preload="metadata" src="${audioUrl}"></audio>
<div class="controls">
<button type="button" class="btn-skip-back" aria-label="10 Sekunden zurück">&laquo; 10s</button>
<button type="button" class="btn-skip-ahead" aria-label="10 Sekunden vor">10s &raquo;</button>
</div>
<div class="setting-row">
<label for="speed">Geschwindigkeit</label>
<div class="speed-wrapper">
<button type="button" class="btn-rate btn-decrease-playback-rate" aria-label="Langsamer">&minus;</button>
<input type="range" class="speed" id="speed" value="${speed}" min="1" max="3.5" step="0.1">
<span class="speed-status"></span>
<button type="button" class="btn-rate btn-increase-playback-rate" aria-label="Schneller">+</button>
</div>
</div>
<div class="setting-row">
<label><input type="checkbox" class="skip-intro"${skipIntro ? " checked" : ""}> Intro überspringen</label>
</div>
<p class="source"><a href="${audioUrl}" target="_blank" rel="noopener">Quelle: tagesschau.de</a></p>`;

const audio = section.querySelector("audio");
const speedInput = section.querySelector(".speed");
const speedStatus = section.querySelector(".speed-status");
const skipIntroCheckbox = section.querySelector(".skip-intro");

function setSpeed(rate, updateSlider) {
rate = Math.min(3.5, Math.max(1, Number(rate.toFixed(1))));
audio.playbackRate = rate;
if (updateSlider) speedInput.value = rate;
speedStatus.textContent = rate.toFixed(1) + "\u00d7";
saveSetting("speed", rate);
}

function seekTo(seconds) {
const duration = audio.duration;
if (Number.isFinite(duration)) seconds = Math.min(seconds, duration);
audio.currentTime = Math.max(0, seconds);
}

skipIntroCheckbox.addEventListener("change", function () {
saveSetting("skipIntro", this.checked);
// Wiedergabe pausieren, springen und vorherigen Zustand fortsetzen
const wasPlaying = !audio.paused;
audio.pause();
audio.currentTime = this.checked ? INTRO_SECONDS : 0;
if (wasPlaying) audio.play();
});

speedInput.addEventListener("input", () => setSpeed(Number(speedInput.value), false));
section.querySelector(".btn-increase-playback-rate").addEventListener("click", () => setSpeed(audio.playbackRate + 0.1, true));
section.querySelector(".btn-decrease-playback-rate").addEventListener("click", () => setSpeed(audio.playbackRate - 0.1, true));
section.querySelector(".btn-skip-back").addEventListener("click", () => seekTo(audio.currentTime - 10));
section.querySelector(".btn-skip-ahead").addEventListener("click", () => seekTo(audio.currentTime + 10));

document.addEventListener("keydown", (e) => {
// Tastaturkürzel nicht stören, wenn ein Bedienelement den Fokus hat
const target = e.target;
if (target instanceof HTMLElement && target.matches("input, button, a, select, textarea")) return;
if (e.code === "Space") {
e.preventDefault();
if (audio.paused) audio.play();else audio.pause();
} else if (e.code === "ArrowLeft") {
e.preventDefault();
seekTo(audio.currentTime - 10);
} else if (e.code === "ArrowRight") {
e.preventDefault();
seekTo(audio.currentTime + 10);
}
});

setSpeed(speed, true);
audio.currentTime = skipIntro ? INTRO_SECONDS : 0;
}

function loadEpisode() {
showStatus("Lade aktuellen Beitrag\u2026");
fetch(FEED_URL)
.then((res) => {
if (!res.ok) throw new Error("HTTP " + res.status);
return res.text();
})
.then((data) => {
const xmlDoc = new DOMParser().parseFromString(data, "text/xml");
const item = xmlDoc.querySelector("item");
const enclosure = item && item.querySelector("enclosure");
const pubDate = item && item.querySelector("pubDate");
if (!enclosure || !pubDate) throw new Error("Feed-Format unerwartet");
const pubTime = formatPubTime(pubDate.textContent);
showEpisode(enclosure.getAttribute("url"), pubTime || "--:--");
})
.catch(() => showStatus("Beitrag konnte nicht geladen werden.", true));
}

loadEpisode();
})();
