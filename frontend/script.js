// ================================
// Configuration (Auto-Detect API)
// ================================
let API_BASE_URL;

if (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") {
    API_BASE_URL = "http://localhost:5001/api";
} else {
    // Same LAN IP as the frontend, but Flask's port 5001
    API_BASE_URL = `http://${window.location.hostname}:5001/api`;
}

console.log("🌐 Using API base:", API_BASE_URL);

// ================================
// Helpers
// ================================
const $ = (id) => document.getElementById(id);

function showLoading() { $('loadingOverlay').style.display = 'flex'; }
function hideLoading() { $('loadingOverlay').style.display = 'none'; }

function hideResult() { $('resultContainer').style.display = 'none'; }

function updateCharacterCount() {
    const text = $('newsText').value;
    const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
    console.log(`Words: ${wordCount}, Characters: ${text.length}`);
}

function clearText() {
    $('newsTitle').value = '';
    const textarea = $('newsText');
    textarea.value = '';
    textarea.style.height = '';
    hideResult();
    updateCharacterCount();
}

async function pasteText() {
    try {
        const text = await navigator.clipboard.readText();
        $('newsText').value = text;
        updateCharacterCount();
    } catch (err) {
        alert('Please paste manually using Ctrl+V (Windows/Linux) or Cmd+V (Mac)');
    }
}

// ================================
// Main Analysis
// ================================
async function analyzeNews() {
    const title = $('newsTitle').value.trim();
    const text = $('newsText').value.trim();

    if (!text) {
        alert('Please enter some news content to analyze');
        return;
    }
    if (text.length < 20) {
        alert('Please enter at least 20 characters for accurate analysis');
        return;
    }

    const analyzeBtn = $('analyzeBtn');
    const originalHTML = analyzeBtn.innerHTML;

    analyzeBtn.innerHTML = '<span class="loading-spinner"></span>Analyzing...';
    analyzeBtn.disabled = true;
    showLoading();
    hideResult();

    try {
        const response = await fetch(`${API_BASE_URL}/predict`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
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
            throw new Error('Invalid response from server');
        }

        showResult(result);
    } catch (error) {
        console.error('Error:', error);
        alert(`Error analyzing news: ${error.message}`);
    } finally {
        analyzeBtn.innerHTML = originalHTML;
        analyzeBtn.disabled = false;
        hideLoading();
    }
}

// ================================
// Results Display
// ================================
function showResult(result) {
    const container = $('resultContainer');
    const confidencePercent = Math.round(result.confidence * 100);

    if (result.prediction === 'Credible') {
        container.className = 'result-container result-real';
        $('resultIcon').textContent = '✅';
        $('resultTitle').textContent = 'Likely Credible News';
        $('resultSubtitle').textContent = 'This content appears to be authentic and reliable';
        $('resultDetails').innerHTML = `
            <strong>Analysis Summary</strong><br>
            • Content shows characteristics of legitimate journalism<br>
            • Language patterns suggest factual reporting<br>
            • Structure aligns with credible news sources<br>
            • Confidence level: ${confidencePercent}%
        `;
    } else {
        container.className = 'result-container result-fake';
        $('resultIcon').textContent = '⚠️';
        $('resultTitle').textContent = 'Potentially Not Credible News';
        $('resultSubtitle').textContent = 'This content may contain misinformation or bias';
        $('resultDetails').innerHTML = `
            <strong>Warning Signs Detected</strong><br>
            • Sensational language patterns identified<br>
            • Content structure raises credibility concerns<br>
            • May contain unverified claims<br>
            • Please verify with multiple sources
        `;
    }

    // Animate the bar from 0
    const fill = $('confidenceFill');
    fill.style.width = '0%';
    $('confidenceText').textContent = `${confidencePercent}%`;
    container.style.display = 'block';
    requestAnimationFrame(() => {
        requestAnimationFrame(() => { fill.style.width = confidencePercent + '%'; });
    });

    setTimeout(() => {
        container.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
}

// ================================
// Tool Selection (placeholder)
// ================================
function selectTool(toolType) {
    const toolNames = {
        bias: 'Bias Detector',
        sentiment: 'Sentiment Analyzer',
        source: 'Source Checker',
        fact: 'Fact Checker',
        readability: 'Readability Score',
        ai: 'AI Content Detector',
        upgrade: 'Upgrade Features',
        explore: 'Explore'
    };
    alert(`${toolNames[toolType]} selected!\n\nThis feature will be integrated in a future version.`);
}

// ================================
// Modal
// ================================
function openModal() { $('modelModal').classList.add('active'); }
function closeModal() { $('modelModal').classList.remove('active'); }

// ================================
// API Health Check
// ================================
async function checkAPIHealth() {
    try {
        const response = await fetch(`${API_BASE_URL}/health`);
        if (response.ok) {
            console.log('✅ Backend API is running');
            return true;
        }
    } catch (error) {
        console.log('⚠️ Backend API not available');
    }
    return false;
}

// ================================
// Event Listeners
// ================================
document.addEventListener('DOMContentLoaded', function () {
    const textarea = $('newsText');

    // Auto-grow textarea
    textarea.addEventListener('input', function () {
        this.style.height = 'auto';
        this.style.height = Math.max(150, this.scrollHeight) + 'px';
        updateCharacterCount();
    });

    // Close result
    $('closeResult').addEventListener('click', hideResult);

    // Close modal on overlay click
    $('modelModal').addEventListener('click', function (e) {
        if (e.target === this) closeModal();
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', function (e) {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            analyzeNews();
        }
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'c') {
            e.preventDefault();
            clearText();
        }
        if (e.key === 'Escape') closeModal();
    });
});

window.addEventListener('load', function () {
    checkAPIHealth();
    console.log('🔍 TruthBot initialized');
    console.log('Keyboard shortcuts: Ctrl+Enter = Analyze, Ctrl+Shift+C = Clear text');
});