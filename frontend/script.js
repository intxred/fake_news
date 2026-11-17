// ================================
// Configuration (Auto-Detect API)
// ================================
const LOCAL_API = "http://localhost:5001/api";
const LIVE_API = "https://truthbot-api.onrender.com/api";

const isLocal =
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1";

const API_BASE_URL = isLocal ? LOCAL_API : LIVE_API;

console.log("🌐 Using API base:", API_BASE_URL);

const MIN_CHARS = 20;
const HISTORY_KEY = "truthbot.history.v1";
const HISTORY_MAX = 20;
const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ================================
// Helpers
// ================================
const $ = (id) => document.getElementById(id);
const icon = (name) => `<svg class="ico"><use href="#i-${name}"/></svg>`;
const escapeHTML = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function showToast(message, type = "ok") {
    const el = document.createElement("div");
    el.className = "toast" + (type === "err" ? " err" : "");
    el.innerHTML = icon(type === "err" ? "alert" : "check") + `<span>${escapeHTML(message)}</span>`;
    $("toasts").appendChild(el);
    setTimeout(() => {
        el.classList.add("out");
        setTimeout(() => el.remove(), 320);
    }, 2600);
}

function showFieldError(message) {
    const el = $("fieldError");
    el.innerHTML = icon("alert") + `<span>${escapeHTML(message)}</span>`;
    el.hidden = false;
    el.classList.remove("shake");
    void el.offsetWidth; // restart animation
    el.classList.add("shake");
}
function clearFieldError() { $("fieldError").hidden = true; }

// ================================
// Result panel states
// ================================
let lastResult = null; // { title, text, prediction, confidence, ts }

function setState(name) {
    $("stateEmpty").hidden = name !== "empty";
    $("stateLoading").hidden = name !== "loading";
    $("stateError").hidden = name !== "error";
    $("resultContainer").hidden = name !== "result";
}

function hideResult() {
    lastResult = null;
    setState("empty");
}

// ================================
// Editor: counters, clear, paste
// ================================
function updateCharacterCount() {
    const text = $("newsText").value;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    $("wordCount").textContent = words.toLocaleString();
    $("charCount").textContent = text.length.toLocaleString();
    const mins = words / 220;
    $("readTime").textContent = words === 0 ? "0 min" : mins < 1 ? "<1 min" : Math.round(mins) + " min";

    const trimmed = text.trim().length;
    const pct = Math.min(100, (trimmed / MIN_CHARS) * 100);
    $("minMeterFill").style.width = pct + "%";
    const ok = trimmed >= MIN_CHARS;
    $("minMeter").classList.toggle("ok", ok);
    $("minMeterText").textContent = ok ? "Ready to analyze" : `${MIN_CHARS - trimmed} more characters to start`;
}

function growTitle() {
    const t = $("newsTitle");
    t.style.height = "auto";
    t.style.height = t.scrollHeight + "px";
}

function autoGrow() {
    const ta = $("newsText");
    ta.style.height = "auto";
    ta.style.height = Math.min(620, Math.max(320, ta.scrollHeight)) + "px";
}

function clearText() {
    $("newsTitle").value = "";
    growTitle();
    const textarea = $("newsText");
    textarea.value = "";
    textarea.style.height = "";
    clearFieldError();
    hideResult();
    updateCharacterCount();
    textarea.focus();
}

async function pasteText() {
    try {
        const text = await navigator.clipboard.readText();
        $("newsText").value = text;
        autoGrow();
        updateCharacterCount();
        clearFieldError();
        showToast("Pasted from clipboard");
    } catch (err) {
        showToast("Clipboard access is blocked. Paste with Ctrl+V or Cmd+V instead.", "err");
        $("newsText").focus();
    }
}

// ================================
// Sample articles (all invented, for trying the tool)
// ================================
const SAMPLES = [
    {
        label: "Local council budget vote",
        meta: "Measured, attributed reporting",
        title: "City council approves $4.2 million budget for road repairs",
        text:
            "The city council voted 7-2 on Tuesday to approve a $4.2 million budget for road repairs, " +
            "according to a statement from the mayor's office. Council member Dana Whitfield said the funding " +
            "will cover resurfacing on 14 streets over the next 18 months, prioritizing routes with the highest " +
            "traffic counts. Two council members voted against the measure, saying the money should be split " +
            "with drainage projects. The public works department told reporters that work is expected to begin " +
            "in March, pending final contractor bids. Residents can review the full project list on the city's website.",
    },
    {
        label: "Miracle weight-loss trick",
        meta: "Sensational, unsourced claims",
        title: "SHOCKING: Doctors HATE this one weird trick that melts belly fat overnight!!!",
        text:
            "You won't believe what happened when this mom tried a secret ingredient from her kitchen! " +
            "The big pharmaceutical companies don't want you to know about this miracle cure that melts away " +
            "20 pounds in just 3 days with NO exercise and NO diet. Experts are STUNNED. Thousands have already " +
            "tried it and the results are INCREDIBLE. Share this with everyone you love before it gets deleted " +
            "by the government!!! Click now to discover the one thing they are hiding from you.",
    },
    {
        label: "Quarterly earnings report",
        meta: "Business reporting",
        title: "Regional grocer reports 3% rise in quarterly sales",
        text:
            "Northfield Foods reported a 3% increase in quarterly sales on Thursday, driven mainly by higher " +
            "demand for prepared meals and store-brand products. Chief financial officer Marcus Lee told analysts " +
            "that operating costs rose 2.1% over the same period, largely due to transport and labor expenses. " +
            "The company said it plans to open six new stores next year and expects full-year revenue to land " +
            "within its earlier forecast range. Shares were little changed in afternoon trading.",
    },
    {
        label: "Secret government plot",
        meta: "Conspiracy-style claims",
        title: "BREAKING: Leaked memo EXPOSES secret plan to control your mind through tap water",
        text:
            "A anonymous insider has revealed the shocking truth that the mainstream media refuses to report. " +
            "Sources say that a hidden group has been adding chemicals to the water supply for years, and " +
            "everyone is in danger. They are lying to you. Wake up before it is too late! Experts who tried to " +
            "speak out have mysteriously disappeared. Share now, because this will be taken down within hours.",
    },
];

function buildSamplesMenu() {
    const menu = $("samplesMenu");
    menu.innerHTML = SAMPLES.map(
        (s, i) =>
            `<button class="dd-item" role="menuitem" type="button" data-i="${i}">
                <span class="dd-title">${escapeHTML(s.label)}</span>
                <span class="dd-meta">${escapeHTML(s.meta)}</span>
            </button>`
    ).join("");
}

function setSamplesOpen(open) {
    $("samplesMenu").hidden = !open;
    $("samplesBtn").setAttribute("aria-expanded", String(open));
}

function loadSample(i) {
    const s = SAMPLES[i];
    if (!s) return;
    $("newsTitle").value = s.title;
    growTitle();
    $("newsText").value = s.text;
    autoGrow();
    updateCharacterCount();
    clearFieldError();
    hideResult();
    setSamplesOpen(false);
    $("newsText").focus();
}

// ================================
// Writing signals (computed locally, not part of the model)
// ================================
const SENSATIONAL = [
    "shocking", "you won't believe", "miracle", "secret", "they don't want you to know", "exposed", "exposes",
    "wake up", "share this", "share now", "before it gets deleted", "mainstream media", "what they are hiding",
    "doctors hate", "one weird trick", "going viral", "stunned", "mysteriously",
];

function computeSignals(title, text) {
    const full = `${title} ${text}`.trim();
    const words = full.split(/\s+/).filter(Boolean);
    const signals = [];

    const capsWords = words.filter((w) => {
        const letters = w.replace(/[^A-Za-z]/g, "");
        return letters.length >= 4 && letters === letters.toUpperCase();
    });
    if (capsWords.length >= 3) {
        signals.push({ kind: "warn", name: "Lots of ALL-CAPS words", detail: `${capsWords.length} found, which often signals pressure or outrage.` });
    } else {
        signals.push({ kind: "good", name: "Calm capitalization", detail: "No heavy use of ALL-CAPS words." });
    }

    const bangs = (full.match(/!/g) || []).length;
    if (bangs >= 2) {
        signals.push({ kind: "warn", name: "Heavy exclamation use", detail: `${bangs} exclamation marks.` });
    } else {
        signals.push({ kind: "good", name: "Neutral punctuation", detail: "Few or no exclamation marks." });
    }

    const lower = full.toLowerCase();
    const hits = SENSATIONAL.filter((p) => lower.includes(p));
    if (hits.length) {
        const shown = hits.slice(0, 3).map((h) => `"${h}"`).join(", ");
        signals.push({ kind: "warn", name: "Sensational phrasing", detail: `Found ${shown}${hits.length > 3 ? " and more" : ""}.` });
    } else {
        signals.push({ kind: "good", name: "No clickbait phrases", detail: "Common sensational phrases weren't found." });
    }

    if (/\b(said|says|according to|told|reported|stated|announced|statement)\b/i.test(text) || /["“”]/.test(text)) {
        signals.push({ kind: "good", name: "Attributes its claims", detail: "Names a speaker or source for some statements." });
    } else {
        signals.push({ kind: "warn", name: "No attributed sources", detail: "Nobody is quoted or cited in the text." });
    }

    if (/\d/.test(text)) {
        signals.push({ kind: "good", name: "Includes specifics", detail: "Contains figures or dates you can check." });
    } else {
        signals.push({ kind: "neutral", name: "Few checkable details", detail: "No numbers or dates to verify." });
    }

    if (words.length < 80) {
        signals.push({ kind: "neutral", name: "Short text", detail: "Longer excerpts give the model more to work with." });
    }
    return signals;
}

// ================================
// Main Analysis
// ================================
let analyzing = false;

async function analyzeNews() {
    if (analyzing) return;
    const title = $("newsTitle").value.trim();
    const text = $("newsText").value.trim();

    if (!text) {
        showFieldError("Add some article text to analyze.");
        $("newsText").focus();
        return;
    }
    if (text.length < MIN_CHARS) {
        showFieldError(`Add at least ${MIN_CHARS} characters for an accurate analysis.`);
        $("newsText").focus();
        return;
    }
    clearFieldError();

    const analyzeBtn = $("analyzeBtn");
    const originalHTML = analyzeBtn.innerHTML;
    analyzing = true;
    analyzeBtn.innerHTML = '<span class="btn-spinner"></span><span class="btn-label">Analyzing...</span>';
    analyzeBtn.disabled = true;
    $("editor").classList.add("is-analyzing");
    selectTab("result");
    setState("loading");
    if (window.innerWidth <= 1080) $("panel").scrollIntoView({ behavior: "smooth", block: "start" });

    try {
        const response = await fetch(`${API_BASE_URL}/predict`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                title: title,
                text: text,
                timestamp: new Date().toISOString()
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const result = await response.json();

        if (!result.prediction || result.confidence === undefined) {
            throw new Error("Invalid response from server");
        }

        const entry = { title, text, prediction: result.prediction, confidence: Number(result.confidence), ts: Date.now() };
        showResult(result, entry);
        saveToHistory(entry);
    } catch (error) {
        console.error("Error:", error);
        $("errorMsg").textContent = /Failed to fetch|NetworkError|Load failed/i.test(error.message)
            ? "The analysis server didn't respond. It may be starting up, so try again in a moment."
            : `Analysis failed: ${error.message}`;
        setState("error");
    } finally {
        analyzeBtn.innerHTML = originalHTML;
        analyzeBtn.disabled = false;
        $("editor").classList.remove("is-analyzing");
        analyzing = false;
    }
}

// ================================
// Results Display
// ================================
function confidenceBand(c) {
    if (c < 0.6) return "Low";
    if (c < 0.8) return "Moderate";
    if (c < 0.92) return "High";
    return "Very high";
}

function showResult(result, entry) {
    const confidence = Math.max(0, Math.min(1, Number(result.confidence)));
    const confidencePercent = Math.round(confidence * 100);
    const isReal = result.prediction === "Credible";
    const container = $("resultContainer");

    lastResult = entry || lastResult;

    container.className = "result " + (isReal ? "is-real" : "is-fake");
    $("verdictWord").textContent = isReal ? "REAL" : "FAKE";
    $("resultTitle").textContent = isReal ? "Likely Credible News" : "Potentially Not Credible News";
    $("resultSubtitle").textContent = isReal
        ? "This content appears to be authentic and reliable"
        : "This content may contain misinformation or bias";
    $("confidenceBand").textContent = confidenceBand(confidence);

    // Signals
    const t = (lastResult && lastResult.title) || "";
    const x = (lastResult && lastResult.text) || "";
    $("signalList").innerHTML = computeSignals(t, x)
        .map((s) => `<li class="signal ${s.kind}">${icon(s.kind === "good" ? "check" : s.kind === "warn" ? "alert" : "clock")}<div><b>${escapeHTML(s.name)}.</b> <span>${escapeHTML(s.detail)}</span></div></li>`)
        .join("");

    setState("result");

    // Reset, then animate
    const fill = $("gaugeFill");
    const marker = $("spectrumMarker");
    const circumference = 2 * Math.PI * 52;
    fill.style.strokeDashoffset = circumference;
    marker.style.left = "50%";
    $("confidenceText").textContent = "0";
    container.classList.remove("play");
    void container.offsetWidth;
    container.classList.add("play");

    const realProb = isReal ? confidence : 1 - confidence;
    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            fill.style.strokeDashoffset = circumference * (1 - confidence);
            marker.style.left = Math.min(96, Math.max(4, realProb * 100)) + "%";
        });
    });
    countUp($("confidenceText"), confidencePercent);

    if (window.innerWidth <= 1080) {
        setTimeout(() => $("panel").scrollIntoView({ behavior: "smooth", block: "start" }), 100);
    }
}

function countUp(el, to) {
    if (REDUCED_MOTION) { el.textContent = to; return; }
    const start = performance.now();
    const dur = 1100;
    function frame(now) {
        const p = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(to * eased);
        if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
}

// ================================
// Copy results
// ================================
function buildResultText() {
    if (!lastResult) return "";
    const isReal = lastResult.prediction === "Credible";
    const c = Math.round(lastResult.confidence * 100);
    const signals = computeSignals(lastResult.title, lastResult.text)
        .map((s) => `- ${s.name}: ${s.detail}`).join("\n");
    return [
        "TruthBot analysis",
        lastResult.title ? `Headline: ${lastResult.title}` : null,
        `Verdict: ${isReal ? "REAL (Likely Credible News)" : "FAKE (Potentially Not Credible News)"}`,
        `Confidence: ${c}% (${confidenceBand(lastResult.confidence)})`,
        "",
        "Writing signals:",
        signals,
        "",
        `Analyzed on ${new Date(lastResult.ts).toLocaleString()}.`,
        "This is an AI estimate, not a fact-check.",
    ].filter((l) => l !== null).join("\n");
}

async function copyResults() {
    const text = buildResultText();
    if (!text) return;
    try {
        await navigator.clipboard.writeText(text);
    } catch (e) {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); } catch (_) { /* ignore */ }
        ta.remove();
    }
    const btn = $("copyBtn");
    const span = btn.querySelector("span");
    btn.querySelector("use").setAttribute("href", "#i-check");
    span.textContent = "Copied";
    showToast("Results copied to clipboard");
    setTimeout(() => {
        btn.querySelector("use").setAttribute("href", "#i-copy");
        span.textContent = "Copy results";
    }, 1800);
}

// ================================
// History (localStorage, per browser)
// ================================
function loadHistory() {
    try {
        const raw = localStorage.getItem(HISTORY_KEY);
        const list = raw ? JSON.parse(raw) : [];
        return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
}
function storeHistory(list) {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list)); } catch (e) { /* storage unavailable */ }
}

let historyList = [];

function saveToHistory(entry) {
    const item = { ...entry, id: String(entry.ts) + Math.random().toString(36).slice(2, 6), text: entry.text.slice(0, 20000) };
    historyList = [item, ...historyList].slice(0, HISTORY_MAX);
    storeHistory(historyList);
    renderHistory();
}

function timeAgo(ts) {
    const s = Math.round((Date.now() - ts) / 1000);
    if (s < 60) return "Just now";
    const m = Math.round(s / 60);
    if (m < 60) return `${m} min ago`;
    const h = Math.round(m / 60);
    if (h < 24) return `${h} hr ago`;
    const d = Math.round(h / 24);
    return d === 1 ? "Yesterday" : `${d} days ago`;
}

function renderHistory() {
    const list = $("historyList");
    const n = historyList.length;
    $("historyEmpty").hidden = n > 0;
    $("clearHistory").hidden = n === 0;
    $("historyCount").hidden = n === 0;
    $("historyCount").textContent = n;
    list.innerHTML = historyList.map((h) => {
        const real = h.prediction === "Credible";
        const label = h.title || h.text.slice(0, 90);
        return `<li class="h-item">
            <button class="h-open" type="button" data-id="${h.id}">
                <span class="h-top">
                    <span class="h-badge ${real ? "real" : "fake"}">${real ? "Real" : "Fake"}</span>
                    <span class="h-conf">${Math.round(h.confidence * 100)}%</span>
                    <span class="h-time">${timeAgo(h.ts)}</span>
                </span>
                <span class="h-title">${escapeHTML(label)}</span>
            </button>
            <button class="h-del" type="button" data-del="${h.id}" aria-label="Delete this analysis">${icon("trash")}</button>
        </li>`;
    }).join("");
}

function openHistoryItem(id) {
    const h = historyList.find((x) => x.id === id);
    if (!h) return;
    $("newsTitle").value = h.title;
    growTitle();
    $("newsText").value = h.text;
    autoGrow();
    updateCharacterCount();
    clearFieldError();
    selectTab("result");
    showResult({ prediction: h.prediction, confidence: h.confidence }, h);
}

// ================================
// Tabs
// ================================
function selectTab(name) {
    const isResult = name === "result";
    $("tabResult").classList.toggle("is-active", isResult);
    $("tabHistory").classList.toggle("is-active", !isResult);
    $("tabResult").setAttribute("aria-selected", String(isResult));
    $("tabHistory").setAttribute("aria-selected", String(!isResult));
    $("paneResult").hidden = !isResult;
    $("paneHistory").hidden = isResult;
    if (!isResult) renderHistory();
}

// ================================
// Tool Selection (placeholder)
// ================================
function selectTool(toolType) {
    const toolNames = {
        bias: "Bias Detector",
        sentiment: "Sentiment Analyzer",
        source: "Source Checker",
        fact: "Fact Checker",
        readability: "Readability Score",
        ai: "AI Content Detector",
        upgrade: "Upgrade",
        explore: "Explore"
    };
    showToast(`${toolNames[toolType] || "This feature"} is coming in a future version.`);
}

// ================================
// Modal
// ================================
let lastFocus = null;
function openModal() {
    lastFocus = document.activeElement;
    $("modelModal").classList.add("active");
    const close = document.querySelector(".modal-close");
    if (close) setTimeout(() => close.focus(), 50);
}
function closeModal() {
    $("modelModal").classList.remove("active");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
}

// ================================
// API Health Check
// ================================
async function checkAPIHealth() {
    try {
        const response = await fetch(`${API_BASE_URL}/health`);
        if (response.ok) {
            console.log("✅ Backend API is running");
            return true;
        }
    } catch (error) {
        console.log("⚠️ Backend API not available");
    }
    return false;
}


// ================================
// Hero demo (illustrated example, not a live result)
// ================================
const HERO_CLIPS = {
    fake: {
        verdict: "FAKE", conf: 94,
        headline: 'Doctors <span class="mark">hate this one weird trick</span> that melts belly fat overnight<span class="mark">!!!</span>',
        byline: "By Staff Writer &middot; Health",
        body: 'A <span class="mark">secret ingredient</span> from one mom\'s kitchen has the pharmaceutical industry panicking. Thousands have already tried it and the results are incredible. No diet. No exercise. <span class="mark">Share before it\'s deleted.</span>',
        chips: [["warn", "Sensational phrasing"], ["warn", "No sources quoted"], ["warn", "Heavy exclamation"]],
    },
    real: {
        verdict: "REAL", conf: 87,
        headline: "City council approves $4.2 million budget for road repairs",
        byline: "By Staff Writer &middot; Local",
        body: 'The council voted <span class="mark good">7-2 on Tuesday</span>, <span class="mark good">according to a statement from the mayor&rsquo;s office</span>. Council member Dana Whitfield <span class="mark good">said</span> the funding will cover resurfacing on 14 streets over 18 months, starting in March.',
        chips: [["good", "Sources attributed"], ["good", "Checkable figures"], ["good", "Neutral tone"]],
    },
};

function initHeroDemo() {
    const root = $("heroDemo");
    if (!root) return;
    const clip = $("clip"), result = $("demoResult");
    const tabs = Array.from(root.querySelectorAll(".demo-tab"));
    let timers = [], auto = !REDUCED_MOTION, current = "fake";

    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    const stop = () => { timers.forEach(clearTimeout); timers = []; };

    function play(kind) {
        stop();
        current = kind;
        const d = HERO_CLIPS[kind];
        tabs.forEach((t) => {
            const on = t.dataset.kind === kind;
            t.classList.toggle("is-active", on);
            t.setAttribute("aria-pressed", String(on));
        });
        root.classList.toggle("is-real", kind === "real");

        // reset
        clip.className = "clip is-" + kind;
        result.classList.remove("show");
        $("demoMeter").style.width = "0%";
        $("demoConf").textContent = "0%";
        $("clipHeadline").innerHTML = d.headline;
        $("clipByline").innerHTML = d.byline;
        $("clipBody").innerHTML = d.body;
        $("clipStampWord").textContent = d.verdict;
        $("demoChips").innerHTML = d.chips
            .map(([k, t]) => `<li class="demo-chip ${k}">${icon(k === "good" ? "check" : "alert")}${t}</li>`).join("");
        const marks = Array.from(clip.querySelectorAll(".mark"));

        const finish = () => {
            clip.classList.add("is-flagged", "stamped");
            marks.forEach((m) => m.classList.add("on"));
            result.classList.add("show");
            $("demoMeter").style.width = d.conf + "%";
            countUpPct($("demoConf"), d.conf);
        };

        if (REDUCED_MOTION) {
            clip.classList.add("is-flagged", "stamped");
            marks.forEach((m) => m.classList.add("on"));
            result.classList.add("show");
            $("demoMeter").style.width = d.conf + "%";
            $("demoConf").textContent = d.conf + "%";
            return;
        }

        later(() => clip.classList.add("is-scanning"), 500);
        marks.forEach((m, i) => later(() => { clip.classList.add("is-flagged"); m.classList.add("on"); }, 1000 + i * 420));
        later(() => {
            clip.classList.add("stamped");
            result.classList.add("show");
            $("demoMeter").style.width = d.conf + "%";
            countUpPct($("demoConf"), d.conf);
        }, 1000 + marks.length * 420 + 350);
        if (auto) later(() => play(current === "fake" ? "real" : "fake"), 8500);
    }

    tabs.forEach((t) => t.addEventListener("click", () => { auto = false; play(t.dataset.kind); }));

    // Pause the loop when the hero is off-screen
    new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting) { if (!timers.length) play(current); }
        else stop();
    }, { threshold: 0.2 }).observe(root);
}

function countUpPct(el, to) {
    const start = performance.now();
    (function frame(now) {
        const p = Math.min(1, (now - start) / 1000);
        el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))) + "%";
        if (p < 1) requestAnimationFrame(frame);
    })(start);
}

// ================================
// How it works (interactive stepper)
// ================================
function initSteps() {
    const steps = Array.from(document.querySelectorAll(".step"));
    const views = Array.from(document.querySelectorAll(".stage-view"));
    const bar = $("stepProgress");
    const DURATION = 6000;
    let current = 0, timer = null, auto = !REDUCED_MOTION, visible = false;

    function go(i) {
        current = i;
        steps.forEach((s, k) => {
            s.classList.toggle("is-active", k === i);
            s.setAttribute("aria-selected", String(k === i));
        });
        views.forEach((v, k) => v.classList.toggle("is-active", k === i));
        restart();
    }
    function restart() {
        clearTimeout(timer);
        bar.style.transition = "none";
        bar.style.width = "0%";
        if (!auto || !visible) return;
        void bar.offsetWidth;
        bar.style.transition = `width ${DURATION}ms linear`;
        bar.style.width = "100%";
        timer = setTimeout(() => go((current + 1) % steps.length), DURATION);
    }
    steps.forEach((s, i) => s.addEventListener("click", () => { auto = false; go(i); }));

    // Only run the autoplay while the section is on screen
    new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        restart();
    }, { threshold: 0.35 }).observe($("how"));
}

// ================================
// Header: scroll state, scroll-spy, mobile menu
// ================================
function initHeader() {
    const header = $("header");
    const toggle = $("menuToggle");
    const nav = $("nav");

    const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    function setMenu(open) {
        nav.classList.toggle("open", open);
        toggle.setAttribute("aria-expanded", String(open));
        toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    }
    toggle.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
    nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
    document.addEventListener("click", (e) => {
        if (nav.classList.contains("open") && !nav.contains(e.target) && !toggle.contains(e.target)) setMenu(false);
    });

    const links = Array.from(nav.querySelectorAll("a[data-spy]"));
    const spy = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
            if (en.isIntersecting) {
                links.forEach((l) => l.classList.toggle("is-active", l.dataset.spy === en.target.id));
            }
        });
    }, { rootMargin: "-45% 0px -50% 0px" });
    links.forEach((l) => { const t = $(l.dataset.spy); if (t) spy.observe(t); });

    window.addEventListener("scroll", () => {
        if (window.scrollY < 300) links.forEach((l) => l.classList.remove("is-active"));
    }, { passive: true });

    return setMenu;
}

// ================================
// Event Listeners
// ================================
document.addEventListener("DOMContentLoaded", function () {
    $("year").textContent = new Date().getFullYear();

    const textarea = $("newsText");
    textarea.addEventListener("input", function () {
        autoGrow();
        updateCharacterCount();
        if (this.value.trim().length >= MIN_CHARS) clearFieldError();
    });
    updateCharacterCount();

    // Headline: wraps instead of scrolling; Enter moves to the body
    $("newsTitle").addEventListener("input", growTitle);
    $("newsTitle").addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) { e.preventDefault(); textarea.focus(); }
    });
    growTitle();

    // Result actions
    $("closeResult").addEventListener("click", hideResult);
    $("copyBtn").addEventListener("click", copyResults);

    // Tabs
    $("tabResult").addEventListener("click", () => selectTab("result"));
    $("tabHistory").addEventListener("click", () => selectTab("history"));

    // History
    historyList = loadHistory();
    renderHistory();
    $("historyList").addEventListener("click", (e) => {
        const del = e.target.closest("[data-del]");
        if (del) {
            historyList = historyList.filter((h) => h.id !== del.dataset.del);
            storeHistory(historyList);
            renderHistory();
            return;
        }
        const open = e.target.closest("[data-id]");
        if (open) openHistoryItem(open.dataset.id);
    });
    $("clearHistory").addEventListener("click", () => {
        historyList = [];
        storeHistory(historyList);
        renderHistory();
        showToast("History cleared");
    });

    // Samples dropdown
    buildSamplesMenu();
    $("samplesBtn").addEventListener("click", (e) => {
        e.stopPropagation();
        setSamplesOpen($("samplesMenu").hidden);
    });
    $("samplesMenu").addEventListener("click", (e) => {
        const item = e.target.closest("[data-i]");
        if (item) loadSample(Number(item.dataset.i));
    });
    document.addEventListener("click", (e) => {
        if (!$("samplesMenu").hidden && !$("samplesMenu").contains(e.target)) setSamplesOpen(false);
    });

    // Close modal on overlay click
    $("modelModal").addEventListener("click", function (e) {
        if (e.target === this) closeModal();
    });

    const setMenu = initHeader();
    initSteps();
    initHeroDemo();

    // Keyboard shortcuts
    document.addEventListener("keydown", function (e) {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            analyzeNews();
        }
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "c") {
            e.preventDefault();
            clearText();
        }
        if (e.key === "Escape") {
            closeModal();
            setSamplesOpen(false);
            setMenu(false);
        }
    });
});

window.addEventListener("load", function () {
    checkAPIHealth();
    console.log("🔍 TruthBot initialized");
    console.log("Keyboard shortcuts: Ctrl+Enter = Analyze, Ctrl+Shift+C = Clear text");
});
