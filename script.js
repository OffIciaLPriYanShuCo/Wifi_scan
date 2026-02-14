// Global variables
let html5QrCode = null;
let isScanning = false;

// DOM Elements
const modeBtns = document.querySelectorAll('.mode-btn');
const modeContents = document.querySelectorAll('.mode-content');
const startScanBtn = document.getElementById('startScanBtn');
const stopScanBtn = document.getElementById('stopScanBtn');
const scanAgainBtn = document.getElementById('scanAgainBtn');
const startScreen = document.getElementById('startScreen');
const reader = document.getElementById('reader');
const scannerControls = document.getElementById('scannerControls');
const resultContainer = document.getElementById('resultContainer');
const toast = document.getElementById('toast');
const openLensBtn = document.getElementById('openLensBtn');

// Mode switching
modeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        const mode = btn.dataset.mode;
        switchMode(mode);
    });
});

// Switch link in alternative section
document.querySelectorAll('.switch-link').forEach(link => {
    link.addEventListener('click', () => {
        const target = link.dataset.target;
        switchMode(target);
    });
});

function switchMode(mode) {
    // Stop scanning if active
    if (isScanning) {
        stopScanning();
    }

    // Update mode buttons
    modeBtns.forEach(btn => {
        if (btn.dataset.mode === mode) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    // Update mode content
    modeContents.forEach(content => {
        if (content.classList.contains(`${mode}-mode`)) {
            content.classList.add('active');
        } else {
            content.classList.remove('active');
        }
    });
}

// Auto-Connect Mode - Open Google Lens
openLensBtn.addEventListener('click', (e) => {
    // Detect if on Android
    const isAndroid = /Android/i.test(navigator.userAgent);
    
    if (isAndroid) {
        // Try to open Google Lens
        // Note: This may not work on all Android devices
        // Fallback instructions are provided in the UI
        setTimeout(() => {
            showToast('If Google Lens didn\'t open, please open it manually');
        }, 1000);
    } else {
        e.preventDefault();
        showToast('Please use Google Lens app manually on your device');
    }
});

// Scan Mode - Start Camera
startScanBtn.addEventListener('click', async () => {
    await startScanning();
});

// Stop Scanning
stopScanBtn.addEventListener('click', () => {
    stopScanning();
});

// Scan Again
scanAgainBtn.addEventListener('click', () => {
    resultContainer.classList.remove('active');
    startScanning();
});

// Copy buttons
document.querySelectorAll('.copy-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const type = btn.dataset.copy;
        let textToCopy = '';
        
        if (type === 'ssid') {
            textToCopy = document.getElementById('resultSsid').textContent;
        } else if (type === 'password') {
            textToCopy = document.getElementById('resultPassword').textContent;
        }
        
        copyToClipboard(textToCopy);
    });
});

// Start scanning function
async function startScanning() {
    try {
        startScreen.style.display = 'none';
        reader.style.display = 'block';
        scannerControls.style.display = 'block';
        resultContainer.classList.remove('active');

        html5QrCode = new Html5Qrcode("reader");
        
        const config = {
            fps: 10,
            qrbox: { width: 250, height: 250 },
            aspectRatio: 1.0
        };

        await html5QrCode.start(
            { facingMode: "environment" },
            config,
            onScanSuccess,
            onScanError
        );

        isScanning = true;
    } catch (err) {
        console.error('Error starting camera:', err);
        showToast('Error: Could not access camera. Please grant camera permission.');
        resetScannerUI();
    }
}

// Stop scanning function
function stopScanning() {
    if (html5QrCode && isScanning) {
        html5QrCode.stop().then(() => {
            html5QrCode.clear();
            resetScannerUI();
        }).catch(err => {
            console.error('Error stopping camera:', err);
        });
    }
}

// Reset scanner UI
function resetScannerUI() {
    reader.style.display = 'none';
    scannerControls.style.display = 'none';
    startScreen.style.display = 'block';
    isScanning = false;
}

// QR Code scan success callback
function onScanSuccess(decodedText, decodedResult) {
    console.log('QR Code detected:', decodedText);
    
    // Stop scanning
    stopScanning();
    
    // Parse WiFi QR code
    const wifiData = parseWiFiQRCode(decodedText);
    
    if (wifiData) {
        displayWiFiCredentials(wifiData);
    } else {
        showToast('Invalid WiFi QR code format');
        resetScannerUI();
    }
}

// QR Code scan error callback (silent)
function onScanError(errorMessage) {
    // Silent - scanning continues
}

// Parse WiFi QR code format
function parseWiFiQRCode(qrText) {
    // WiFi QR format: WIFI:T:WPA;S:MyNetwork;P:MyPassword;H:false;;
    
    if (!qrText.startsWith('WIFI:')) {
        return null;
    }
    
    const data = {
        ssid: '',
        password: '',
        security: '',
        hidden: false
    };
    
    // Extract fields
    const ssidMatch = qrText.match(/S:([^;]*);/);
    const passwordMatch = qrText.match(/P:([^;]*);/);
    const securityMatch = qrText.match(/T:([^;]*);/);
    const hiddenMatch = qrText.match(/H:([^;]*);/);
    
    if (ssidMatch) {
        data.ssid = unescapeWiFiString(ssidMatch[1]);
    }
    
    if (passwordMatch) {
        data.password = unescapeWiFiString(passwordMatch[1]);
    }
    
    if (securityMatch) {
        data.security = securityMatch[1];
    }
    
    if (hiddenMatch) {
        data.hidden = hiddenMatch[1] === 'true';
    }
    
    return data;
}

// Unescape WiFi string (reverse of escape in QR generation)
function unescapeWiFiString(str) {
    return str.replace(/\\;/g, ';')
              .replace(/\\,/g, ',')
              .replace(/\\:/g, ':')
              .replace(/\\"/g, '"')
              .replace(/\\\\/g, '\\');
}

// Display WiFi credentials
function displayWiFiCredentials(data) {
    document.getElementById('resultSsid').textContent = data.ssid || 'Not specified';
    document.getElementById('resultPassword').textContent = data.password || 'No password (Open network)';
    document.getElementById('resultSecurity').textContent = 
        data.security === 'WPA' ? 'WPA/WPA2/WPA3' : 
        data.security === 'WEP' ? 'WEP' : 
        data.security === 'nopass' ? 'None (Open Network)' : 
        data.security || 'Unknown';
    document.getElementById('resultHidden').textContent = data.hidden ? 'Yes' : 'No';
    document.getElementById('connectSsid').textContent = data.ssid || 'Unknown';
    
    resultContainer.classList.add('active');
    
    // Scroll to result
    resultContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// Copy to clipboard function
function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
            showToast('Copied to clipboard!');
        }).catch(err => {
            console.error('Copy failed:', err);
            fallbackCopy(text);
        });
    } else {
        fallbackCopy(text);
    }
}

// Fallback copy method
function fallbackCopy(text) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    
    try {
        document.execCommand('copy');
        showToast('Copied to clipboard!');
    } catch (err) {
        console.error('Fallback copy failed:', err);
        showToast('Could not copy to clipboard');
    }
    
    document.body.removeChild(textarea);
}

// Show toast notification
function showToast(message) {
    const toastElement = document.getElementById('toast');
    const toastMessage = document.getElementById('toastMessage');
    
    toastMessage.textContent = message;
    toastElement.classList.add('show');
    
    setTimeout(() => {
        toastElement.classList.remove('show');
    }, 3000);
}

// Detect platform and show appropriate card
function detectPlatform() {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    const isAndroid = /Android/i.test(navigator.userAgent);
    
    // You can use this to highlight the relevant platform card
    if (isIOS) {
        document.querySelector('.ios-card').style.border = '3px solid #667eea';
    } else if (isAndroid) {
        document.querySelector('.android-card').style.border = '3px solid #667eea';
    }
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    detectPlatform();
});

// Clean up on page unload
window.addEventListener('beforeunload', () => {
    if (isScanning) {
        stopScanning();
    }
});
