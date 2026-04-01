
import * as pdfjsLib from 'pdfjs-dist';
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
import mammoth from 'mammoth';

document.addEventListener('DOMContentLoaded', () => {
  // Tabs Logic
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      // Remove active from all
      tabBtns.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));

      // Add active to current
      btn.classList.add('active');
      const targetId = `tab-${btn.dataset.tab}`;
      document.getElementById(targetId).classList.add('active');
    });
  });

  // Drag and Drop Logic
  const dropZone = document.getElementById('drop-zone');
  const fileInput = document.getElementById('file-input');
  const fileInfo = document.getElementById('file-info');

  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, preventDefaults, false);
  });

  function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
  }

  ['dragenter', 'dragover'].forEach(eventName => {
    dropZone.addEventListener(eventName, () => dropZone.classList.add('dragover'), false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, () => dropZone.classList.remove('dragover'), false);
  });

  dropZone.addEventListener('drop', handleDrop, false);
  dropZone.addEventListener('click', () => fileInput.click());

  function handleDrop(e) {
    const dt = e.dataTransfer;
    const files = dt.files;
    handleFiles(files);
  }

  fileInput.addEventListener('change', function () {
    handleFiles(this.files);
  });

  function handleFiles(files) {
    if (files.length > 0) {
      const file = files[0];
      fileInfo.textContent = `Selected file: ${file.name} (${(file.size / 1024).toFixed(2)} KB)`;
      fileInfo.style.color = 'var(--primary)';
    }
  }

  // Form Submission Logic
  const form = document.getElementById('analyze-form');
  const analyzeBtn = document.getElementById('analyze-btn');
  const resultsSection = document.getElementById('results-section');
  const resetBtn = document.getElementById('reset-btn');

  // Helper to extract text from files
  async function extractTextFromFile(file) {
    const ext = file.name.split('.').pop().toLowerCase();

    if (ext === 'txt') {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = () => reject(new Error("Failed to read TXT file"));
        reader.readAsText(file);
      });
    } else if (ext === 'pdf') {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      let text = "";
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        text += content.items.map(item => item.str).join(" ") + "\n";
      }
      return text;
    } else if (ext === 'doc' || ext === 'docx') {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer: arrayBuffer });
      return result.value;
    } else {
      throw new Error("Unsupported file format.");
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    // UI State: Loading
    analyzeBtn.disabled = true;
    analyzeBtn.classList.add('loading');
    analyzeBtn.querySelector('.btn-text').textContent = "Analyzing...";

    const activeTab = document.querySelector('.tab-btn.active').dataset.tab;
    const docLangNode = document.querySelector('input[name="doc-language"]:checked');
    const docLang = docLangNode ? docLangNode.value : 'auto';
    const docTypeNode = document.querySelector('input[name="doc-type"]:checked');
    const docType = docTypeNode ? docTypeNode.value : 'Legal Document';
    const outLang = document.querySelector('input[name="out-language"]:checked').value;
    const userRole = document.querySelector('input[name="user-position"]:checked').value;

    const analyzingModal = document.getElementById('analyzing-modal');
    const progressBar = document.getElementById('analysis-progress-bar');
    const progressText = document.getElementById('analysis-time-left');
    let progressInterval;
    let progress = 0;

    if (analyzingModal) {
      if(progressBar) progressBar.style.width = '0%';
      if(progressText) progressText.textContent = 'Estimating time remaining...';
      analyzingModal.classList.remove('hidden');
      loadAd('modal-ad-container', 'modal');
      
      progressInterval = setInterval(() => {
        progress += (95 - progress) * 0.1; 
        if(progressBar) progressBar.style.width = `${progress}%`;
        const timeRemaining = Math.max(1, Math.round((95 - progress) / 5));
        if(progressText) progressText.textContent = `About ${timeRemaining} seconds remaining...`;
      }, 500);
    }

    try {
      let documentText = "";

      if (activeTab === 'text') {
        documentText = document.getElementById('text-input').value.trim();
        if (!documentText) throw new Error("Please enter some text to analyze.");
      } else {
        const file = fileInput.files[0];
        if (!file) throw new Error("Please upload a file to analyze.");
        documentText = await extractTextFromFile(file);
      }

      // Call Backend API instead
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          docType, docLang, userRole, outLang, documentText
        })
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to analyze document.");
      }

      const parsedResponse = await response.json();

      // Hide form, show results
      form.classList.add('hidden');
      const introInstructions = document.querySelector('.intro-instructions');
      if (introInstructions) introInstructions.classList.add('hidden');
      resultsSection.classList.remove('hidden');
      loadAd('result-ad-container', 'result');

      // Populate data
      document.getElementById('result-summary').textContent = parsedResponse.summary;

      const riskBadge = document.getElementById('risk-badge');
      if (riskBadge) {
        riskBadge.className = 'badge'; // reset class
        const level = (parsedResponse.riskLevel || 'low').toLowerCase();
        if (level === 'high') {
          riskBadge.classList.add('risk-high');
          riskBadge.textContent = 'High Risk Found';
        } else if (level === 'middle') {
          riskBadge.classList.add('risk-middle');
          riskBadge.textContent = 'Middle Risk Found';
        } else {
          riskBadge.classList.add('risk-low');
          riskBadge.textContent = 'Low Risk';
        }
      }

      const pointsList = document.getElementById('result-points');
      pointsList.innerHTML = '';
      if (parsedResponse.isClean || (parsedResponse.risks && parsedResponse.risks.length === 0)) {
        pointsList.classList.remove('caution-list');
        const li = document.createElement('li');
        li.textContent = "✅ " + (parsedResponse.cleanMessage || "No major issues were found in this document.");
        li.style.color = "var(--success)";
        pointsList.appendChild(li);
      } else {
        pointsList.classList.add('caution-list');
        if (parsedResponse.risks && parsedResponse.risks.length > 0) {
          parsedResponse.risks.forEach(risk => {
            const li = document.createElement('li');
            li.textContent = risk;
            pointsList.appendChild(li);
          });
        }
      }

    } catch (error) {
      alert("Error: " + error.message);
      console.error(error);
    } finally {
      clearInterval(progressInterval);
      if (analyzingModal) {
        if(progressBar) progressBar.style.width = '100%';
        if(progressText) progressText.textContent = 'Analysis complete!';
        setTimeout(() => {
          analyzingModal.classList.add('hidden');
        }, 500);
      }
      // Reset button state
      analyzeBtn.disabled = false;
      analyzeBtn.classList.remove('loading');
      analyzeBtn.querySelector('.btn-text').textContent = "⚡️ Start Analyze";
    }
  });

  // Reset Button Logic
  resetBtn.addEventListener('click', () => {
    resultsSection.classList.add('hidden');
    form.classList.remove('hidden');
    const introInstructions = document.querySelector('.intro-instructions');
    if (introInstructions) introInstructions.classList.remove('hidden');
    // Also reset file input text
    fileInput.value = '';
    fileInfo.textContent = 'Supported formats: PDF, DOC, DOCX, TXT';
    fileInfo.style.color = 'var(--text-muted)';
    document.getElementById('text-input').value = '';
  });

  // Modals Logic
  const termsBtn = document.getElementById('open-terms');
  const privacyBtn = document.getElementById('open-privacy');
  const termsModal = document.getElementById('terms-modal');
  const privacyModal = document.getElementById('privacy-modal');
  const closeTermsbtn = document.getElementById('close-terms');
  const closePrivacybtn = document.getElementById('close-privacy');

  function openModal(modal) {
    modal.classList.remove('hidden');
  }

  function closeModal(modal) {
    modal.classList.add('hidden');
  }

  termsBtn.addEventListener('click', () => openModal(termsModal));
  privacyBtn.addEventListener('click', () => openModal(privacyModal));

  closeTermsbtn.addEventListener('click', () => closeModal(termsModal));
  closePrivacybtn.addEventListener('click', () => closeModal(privacyModal));

  // Close when clicking outside of modal content
  window.addEventListener('click', (e) => {
    if (e.target === termsModal) closeModal(termsModal);
    if (e.target === privacyModal) closeModal(privacyModal);
  });
});

// Dynamic AdSense Loader
// Set IS_ADSENSE_APPROVED to true once you have real Google AdSense IDs
const IS_ADSENSE_APPROVED = false; 
const CLIENT_ID = "ca-pub-5053098592567151";
const SLOT_ID_MODAL = "1111111111"; // TBD
const SLOT_ID_RESULTS = "2222222222"; // TBD

function loadAd(containerId, type) {
  const container = document.getElementById(containerId);
  if (!container) return;

  // Clear previous ad contents to avoid AdSense crash on re-render
  container.innerHTML = '';
  const isModal = type === 'modal';

  if (!IS_ADSENSE_APPROVED) {
    // Show visual dev placeholder when AdSense is not yet approved
    const devPlaceholder = document.createElement('div');
    devPlaceholder.className = isModal ? 'ad-placeholder ad-modal' : 'ad-placeholder';
    devPlaceholder.style.margin = isModal ? '1.5rem auto 0' : '2rem auto';
    devPlaceholder.innerHTML = `
      <span>AdSense ${isModal ? 'Square (300x250)' : 'Banner (728x90)'}</span>
      <small>Ad space reserved (Slot: ${isModal ? SLOT_ID_MODAL : SLOT_ID_RESULTS})</small>
    `;
    container.appendChild(devPlaceholder);
    return;
  }

  // Real AdSense element (only runs when IS_ADSENSE_APPROVED = true)
  const ins = document.createElement('ins');
  ins.className = 'adsbygoogle';
  ins.style.display = 'block';
  ins.dataset.adClient = CLIENT_ID;
  ins.dataset.adSlot = isModal ? SLOT_ID_MODAL : SLOT_ID_RESULTS;
  ins.dataset.adFormat = isModal ? 'auto' : 'horizontal';
  ins.dataset.fullWidthResponsive = 'true';

  container.appendChild(ins);
  try {
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  } catch(e) {
    console.warn("AdSense push error:", e);
  }
}
