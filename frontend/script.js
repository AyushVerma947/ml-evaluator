document.addEventListener('DOMContentLoaded', () => {
    // --- Element References ---
    const fileInput = document.getElementById('file-input');
    const fileLabelText = document.getElementById('file-label-text');
    const analyzeBtn = document.getElementById('analyze-btn');
    const loader = document.getElementById('loader');
    const appNav = document.getElementById('app-nav');
    const uploadPage = document.getElementById('upload-page');
    const resultsContainer = document.getElementById('results-container');
    const errorMessageDiv = document.getElementById('error-message');

    // const SERVER_URL = 'http://localhost:5000';
    
    const SERVER_URL = window.location.origin;
    let analysisData = null;
    let accuracyChartInstance;

    // --- Event Listeners ---
    fileInput.addEventListener('change', () => {
        if (fileInput.files.length > 0) {
            fileLabelText.textContent = fileInput.files[0].name;
            analyzeBtn.disabled = false;
        } else {
            fileLabelText.textContent = 'Click to select a .CSV dataset';
            analyzeBtn.disabled = true;
        }
    });

    analyzeBtn.addEventListener('click', handleAnalysis);

    // --- Core Functions ---
    async function handleAnalysis() {
        setUIState('loading');

        if (!fileInput.files[0]) {
            showError('Please select a dataset file first.');
            setUIState('initial');
            return;
        }
        
        const formData = new FormData();
        formData.append('dataset', fileInput.files[0]);

        try {
            const response = await fetch(`${SERVER_URL}/analyze`, { method: 'POST', body: formData });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.details || errorData.error || `Server responded with status: ${response.status}`);
            }
            
            analysisData = await response.json();
            
            setupUIForResults();
            renderAllPages();
            showPage('dashboard');

        } catch (error) {
            console.error('Analysis failed:', error);
            let userMessage = 'An unexpected error occurred.';
            if (error.message.includes('Failed to fetch')) {
                userMessage = 'Could not connect to the server. Please ensure the backend server is running.';
            } else {
                userMessage = `Analysis Failed: ${error.message}`;
            }
            showError(userMessage);
            setUIState('initial');
        }
    }

    function setUIState(state) {
        loader.classList.add('hidden');
        errorMessageDiv.classList.add('hidden');
        analyzeBtn.disabled = false;
        fileInput.disabled = false;

        if (state === 'loading') {
            loader.classList.remove('hidden');
            analyzeBtn.disabled = true;
            fileInput.disabled = true;
        } else if (state === 'results') {
            uploadPage.classList.add('hidden');
            appNav.classList.remove('hidden');
        } else { 
            uploadPage.classList.remove('hidden');
            appNav.classList.add('hidden');
        }
    }

    function setupUIForResults() {
        resultsContainer.innerHTML = '';
        const oldNavLinks = appNav.querySelectorAll('.model-link');
        oldNavLinks.forEach(link => link.remove());
        
        const dashboardPage = document.createElement('section');
        dashboardPage.id = 'dashboard-page';
        dashboardPage.className = 'page';
        resultsContainer.appendChild(dashboardPage);
        
        const dashboardLink = appNav.querySelector('a[href="#dashboard"]');
        const newDashboardLink = dashboardLink.cloneNode(true);
        dashboardLink.parentNode.replaceChild(newDashboardLink, dashboardLink);
        newDashboardLink.addEventListener('click', (e) => {
            e.preventDefault();
            showPage('dashboard');
        });

        Object.keys(analysisData.models).forEach(modelName => {
            const link = document.createElement('a');
            const pageId = modelName.replace(/\s+/g, '-');
            link.href = `#${pageId}`;
            link.textContent = modelName;
            link.className = 'nav-link model-link';
            appNav.appendChild(link);
            link.addEventListener('click', (e) => {
                e.preventDefault();
                showPage(pageId);
            });
            const modelPage = document.createElement('section');
            modelPage.id = `${pageId}-page`;
            modelPage.className = 'page hidden';
            resultsContainer.appendChild(modelPage);
        });

        setUIState('results');
    }
    
    function renderAllPages() {
        renderDashboardPage();
        Object.entries(analysisData.models).forEach(([modelName, modelData]) => {
            renderDetailedModelPage(modelName, modelData);
        });
    }

    function renderDashboardPage() {
        const page = document.getElementById('dashboard-page');
        page.innerHTML = `
            <div class="page-header"><h2>Comparison Dashboard</h2></div>
            <div class="grid-container">
                <div class="card">
                    <h3>Model Accuracy</h3>
                    <div class="chart-container">
                        <canvas id="accuracy-chart"></canvas>
                    </div>
                </div>
                <div class="card">
                    <h3>ROC Curve Comparison</h3>
                    <img src="${SERVER_URL}${analysisData.comparison_plots.roc_curves}?t=${Date.now()}" alt="ROC Curve Comparison">
                </div>
            </div>
        `;
        renderAccuracyChart(analysisData.accuracies);
    }
    
    function renderDetailedModelPage(name, data) {
        const pageId = name.replace(/\s+/g, '-');
        const page = document.getElementById(`${pageId}-page`);
        const report = data.classification_report;
        const weightedAvg = report['weighted avg'];

        page.innerHTML = `
            <div class="page-header"><h2>${name} - Detailed Report</h2></div>
            <div class="metrics-summary">
                <div class="metric-box"><div class="label">Accuracy</div><div class="value">${(data.accuracy * 100).toFixed(2)}%</div></div>
                <div class="metric-box"><div class="label">Precision</div><div class="value">${weightedAvg.precision.toFixed(3)}</div></div>
                <div class="metric-box"><div class="label">Recall</div><div class="value">${weightedAvg.recall.toFixed(3)}</div></div>
                <div class="metric-box"><div class="label">F1-Score</div><div class="value">${weightedAvg['f1-score'].toFixed(3)}</div></div>
            </div>
            <div class="grid-container">
                <div class="card">
                    <h3>Classification Report</h3>
                    ${createReportTable(report)}
                </div>
                <div class="card">
                    <h3>Confusion Matrix</h3>
                    <img src="${SERVER_URL}${data.plots.confusion_matrix}?t=${Date.now()}" alt="Confusion Matrix for ${name}">
                </div>
            </div>
        `;
    }

    function showPage(pageId) {
        document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
        const targetPageId = pageId.endsWith('-page') ? pageId : `${pageId}-page`;
        const targetPage = document.getElementById(targetPageId);
        if(targetPage) {
            targetPage.classList.remove('hidden');
        }
        document.querySelectorAll('.nav-link').forEach(link => link.classList.remove('active'));
        const activeLink = document.querySelector(`.nav-link[href="#${pageId}"]`);
        if(activeLink) {
            activeLink.classList.add('active');
        }
    }
    
    function createReportTable(report) {
        let tableHTML = '<table class="report-table"><thead><tr><th>Metric</th><th>Precision</th><th>Recall</th><th>F1-Score</th><th>Support</th></tr></thead><tbody>';
        for(const key in report) {
            if (typeof report[key] === 'object') {
                const row = report[key];
                tableHTML += `
                    <tr>
                        <td>${key}</td>
                        <td>${row.precision ? row.precision.toFixed(3) : 'N/A'}</td>
                        <td>${row.recall ? row.recall.toFixed(3) : 'N/A'}</td>
                        <td>${row['f1-score'] ? row['f1-score'].toFixed(3) : 'N/A'}</td>
                        <td>${row.support}</td>
                    </tr>
                `;
            }
        }
        tableHTML += '</tbody></table>';
        return tableHTML;
    }

    function renderAccuracyChart(accuracies) {
        if (accuracyChartInstance) accuracyChartInstance.destroy();
        const ctx = document.getElementById('accuracy-chart').getContext('2d');
        accuracyChartInstance = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: Object.keys(accuracies),
                datasets: [{
                    label: 'Accuracy',
                    data: Object.values(accuracies),
                    backgroundColor: 'rgba(0, 123, 255, 0.6)',
                    borderColor: 'rgba(0, 123, 255, 1)',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: { y: { beginAtZero: true, max: 1.0 } },
                plugins: { legend: { display: false } }
            }
        });
    }

    function showError(message) {
        errorMessageDiv.textContent = message;
        errorMessageDiv.classList.remove('hidden');
    }
});