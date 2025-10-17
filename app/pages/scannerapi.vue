<template>
  <div class="scanner-container">
    <header class="app-header">
      <h1>🌍 Product Origin Scanner</h1>
      <p class="subtitle">Scan barcodes to discover product information and origin</p>
    </header>

    <div class="scanner-section">
      <!-- Initial State - Show Start Button -->
      <div v-if="!cameraActive && !scanningComplete" class="initial-state">
        <div class="welcome-card">
          <div class="welcome-icon">📱</div>
          <h2>Ready to Scan</h2>
          <p>Click the button below to start your camera and scan a product barcode</p>
          <button @click="startScanner" class="btn btn-primary btn-large" :disabled="loading">
            {{ loading ? '🔄 Starting...' : '🚀 Start Scanning' }}
          </button>
        </div>
      </div>

      <!-- Camera Active State -->
      <div v-if="cameraActive && !scanningComplete" class="scanner-wrapper">
        <div class="scanner-header">
          <h3>Scanner Active</h3>
          <button @click="stopScanner" class="btn btn-secondary btn-small" :disabled="loading">
            ❌ Stop
          </button>
        </div>
        
        <div class="scanner-status">
          <p class="scanning-active">
            <span class="scanning-indicator"></span>
            {{ loading ? 'Initializing camera...' : 'Point camera at barcode' }}
          </p>
        </div>
        
        <!-- Isolated scanner container - Vue won't touch this -->
        <div class="scanner-viewport-container">
          <div id="html5qr-code-full-region" class="scanner-viewport"></div>
          <div v-if="loading" class="scanner-loading-overlay">
            <div class="spinner-large"></div>
            <p>Starting camera...</p>
          </div>
          <div v-else class="scan-frame-overlay">
            <div class="corner top-left"></div>
            <div class="corner top-right"></div>
            <div class="corner bottom-left"></div>
            <div class="corner bottom-right"></div>
            <div class="scan-line"></div>
          </div>
        </div>
        
        <div class="scanner-actions">
          <button 
            @click="toggleCamera" 
            class="btn btn-secondary"
            :disabled="loading"
          >
            {{ useFrontCamera ? '📷 Switch to Back Camera' : '📱 Switch to Front Camera' }}
          </button>
          <button @click="stopScanner" class="btn btn-danger" :disabled="loading">
            ⏹️ Stop Scanner
          </button>
        </div>
      </div>

      <!-- Loading Product Data -->
      <div v-if="scanningComplete && fetchingProduct" class="loading-product">
        <div class="loading-card">
          <div class="spinner-large"></div>
          <h3>Fetching Product Information</h3>
          <p>Looking up product details...</p>
        </div>
      </div>

      <!-- Scan Result -->
      <div v-if="scanningComplete && !fetchingProduct" class="result-section">
        <div class="result-card" :class="resultClass">
          <div class="result-header">
            <h2>Scan Result</h2>
            <div class="barcode">{{ result }}</div>
          </div>

          <!-- Product Information -->
          <div v-if="productInfo" class="product-info">
            <div class="product-image" v-if="productInfo.image">
              <img :src="productInfo.image" :alt="productInfo.title" />
            </div>
            <div class="product-details">
              <h3 class="product-title">{{ productInfo.title || 'Product Information' }}</h3>
              <p v-if="productInfo.brand" class="product-brand">
                <strong>Brand:</strong> {{ productInfo.brand }}
              </p>
              <p v-if="productInfo.category" class="product-category">
                <strong>Category:</strong> {{ productInfo.category }}
              </p>
              <p v-if="productInfo.description" class="product-description">
                {{ productInfo.description }}
              </p>
            </div>
          </div>

          <!-- Country Information -->
          <div class="country-info">
            <div class="country-flag">{{ flag }}</div>
            <div class="country-details">
              <h3>Made in:</h3>
              <p class="country-name">{{ country }}</p>
            </div>
          </div>
          
          <div v-if="additionalInfo" class="additional-info">
            <p>{{ additionalInfo }}</p>
          </div>

          <!-- API Source Info -->
          <div v-if="productInfo" class="api-source">
            <p>Product information provided by UPCItemDB</p>
          </div>
          
          <div class="result-actions">
            <button @click="restartScan" class="btn btn-primary">
              🔄 Scan Another Product
            </button>
            <button @click="copyResult" class="btn btn-secondary">
              📋 Copy Result
            </button>
            <button @click="resetToInitial" class="btn btn-outline">
              🏠 Back to Home
            </button>
          </div>
        </div>
      </div>

      <!-- Error State -->
      <div v-if="error" class="error-state">
        <div class="error-card">
          <div class="error-icon">⚠️</div>
          <h3>Camera Error</h3>
          <p>{{ error }}</p>
          <div class="error-actions">
            <button @click="retryCamera" class="btn btn-primary">
              🔄 Retry
            </button>
            <button @click="resetToInitial" class="btn btn-secondary">
              🏠 Back to Home
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Instructions -->
    <div v-if="!scanningComplete && !cameraActive && !error" class="instructions">
      <h3>How to use:</h3>
      <div class="instruction-steps">
        <div class="step">
          <span class="step-number">1</span>
          <p>Click "Start Scanning" to activate your camera</p>
        </div>
        <div class="step">
          <span class="step-number">2</span>
          <p>Point your camera at the barcode on the product</p>
        </div>
        <div class="step">
          <span class="step-number">3</span>
          <p>Hold steady until the barcode is detected automatically</p>
        </div>
        <div class="step">
          <span class="step-number">4</span>
          <p>View product details and country of origin</p>
        </div>
      </div>
    </div>

    <footer class="app-footer">
      <p>Supports EAN-13, UPC-A, and other standard barcode formats</p>
      <p>Product data provided by UPCItemDB API</p>
    </footer>
  </div>
</template>

<script setup>
import { Html5Qrcode } from "html5-qrcode";
import { ref, onMounted, onUnmounted, nextTick } from "vue";
import { getCountryFromBarcode } from "~/utils/getCountryFromBarcode.js";

const result = ref("");
const country = ref("");
const flag = ref("");
const loading = ref(false);
const scanningComplete = ref(false);
const cameraActive = ref(false);
const error = ref("");
const useFrontCamera = ref(false);
const additionalInfo = ref("");
const fetchingProduct = ref(false);
const productInfo = ref(null);

let html5QrCode = null;
let isScannerActive = false;

const getFlagEmoji = (countryName) => {
  const flags = {
    India: "🇮🇳",
    China: "🇨🇳",
    "USA & Canada": "🇺🇸🇨🇦",
    Germany: "🇩🇪",
    Japan: "🇯🇵",
    France: "🇫🇷",
    UK: "🇬🇧",
    "United Kingdom": "🇬🇧",
    Russia: "🇷🇺",
    Australia: "🇦🇺",
    "New Zealand": "🇳🇿",
    "South Korea": "🇰🇷",
    Mexico: "🇲🇽",
    Italy: "🇮🇹",
    Spain: "🇪🇸",
    Brazil: "🇧🇷",
    France: "🇫🇷",
    Netherlands: "🇳🇱",
    Switzerland: "🇨🇭",
    Sweden: "🇸🇪",
    Norway: "🇳🇴",
    Finland: "🇫🇮",
    Denmark: "🇩🇰",
    Belgium: "🇧🇪",
    Portugal: "🇵🇹",
    Poland: "🇵🇱",
    Turkey: "🇹🇷",
    Thailand: "🇹🇭",
    Vietnam: "🇻🇳",
    Malaysia: "🇲🇾",
    Indonesia: "🇮🇩",
    Philippines: "🇵🇭",
    "South Africa": "🇿🇦",
    Egypt: "🇪🇬",
    Israel: "🇮🇱",
    "Saudi Arabia": "🇸🇦",
    "United Arab Emirates": "🇦🇪",
  };
  return flags[countryName] || "🌍";
};

const getAdditionalInfo = (countryName) => {
  const infoMap = {
    China: "Many consumer goods are manufactured in China.",
    India: "Known for textiles, pharmaceuticals, and software.",
    "USA & Canada": "Products made in North America.",
    Germany: "Renowned for engineering and automotive products.",
    Japan: "Known for electronics and automotive industries.",
    France: "Famous for luxury goods, wine, and cosmetics.",
    UK: "Known for financial services, pharmaceuticals, and luxury cars.",
    "United Kingdom": "Known for financial services, pharmaceuticals, and luxury cars.",
    Italy: "Famous for fashion, luxury goods, and automotive brands.",
    Spain: "Known for food products, fashion, and automotive.",
    "South Korea": "Renowned for electronics, automotive, and cosmetics.",
  };
  return infoMap[countryName] || "";
};

// Fetch product information from UPCItemDB API
const fetchProductInfo = async (barcode) => {
  try {
    fetchingProduct.value = true;
    
    const response = await fetch(`https://api.upcitemdb.com/prod/trial/lookup?upc=${barcode}`);
    
    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }
    
    const data = await response.json();
    
    if (data.code === 'OK' && data.items && data.items.length > 0) {
      const item = data.items[0];
      
      productInfo.value = {
        title: item.title,
        brand: item.brand,
        category: item.category,
        description: item.description,
        image: item.images && item.images.length > 0 ? item.images[0] : null,
        upc: item.upc,
        ean: item.ean,
      };
    } else {
      productInfo.value = {
        title: 'Product not found in database',
        brand: null,
        category: null,
        description: 'This product is not available in the UPCItemDB database.',
        image: null,
      };
    }
  } catch (err) {
    console.error('Error fetching product info:', err);
    productInfo.value = {
      title: 'Unable to fetch product details',
      brand: null,
      category: null,
      description: 'There was an error retrieving product information from the database.',
      image: null,
    };
  } finally {
    fetchingProduct.value = false;
  }
};

const startScanner = async () => {
  if (isScannerActive) {
    console.log('Scanner already active');
    return;
  }

  loading.value = true;
  cameraActive.value = true;
  error.value = "";
  productInfo.value = null;

  try {
    // Wait for DOM to be ready
    await nextTick();
    
    // Clean up any existing scanner first
    await stopScanner();
    
    // Create new scanner instance
    html5QrCode = new Html5Qrcode("html5qr-code-full-region");
    
    const cameraId = await getCameraId();
    
    console.log('Starting scanner with camera:', cameraId);
    
    await html5QrCode.start(
      cameraId,
      {
        fps: 10,
        qrbox: { width: 250, height: 150 },
        aspectRatio: 1.0,
      },
      (decodedText) => {
        console.log('Barcode detected:', decodedText);
        handleScanResult(decodedText);
      },
      (errorMessage) => {
        // Silent handling - don't log every scan attempt
      }
    );
    
    isScannerActive = true;
    loading.value = false;
    console.log('Scanner started successfully');
    
  } catch (err) {
    console.error("Scanner error:", err);
    handleCameraError(err);
  }
};

const stopScanner = async () => {
  if (html5QrCode && isScannerActive) {
    try {
      console.log('Stopping scanner...');
      await html5QrCode.stop();
      await html5QrCode.clear();
      console.log('Scanner stopped successfully');
    } catch (err) {
      console.error("Error stopping scanner:", err);
      // Force cleanup even if stop fails
      try {
        const scannerElement = document.getElementById('html5qr-code-full-region');
        if (scannerElement) {
          scannerElement.innerHTML = '';
        }
      } catch (cleanupErr) {
        console.error('Cleanup error:', cleanupErr);
      }
    }
  }
  
  isScannerActive = false;
  html5QrCode = null;
  loading.value = false;
};

const getCameraId = async () => {
  try {
    const devices = await Html5Qrcode.getCameras();
    
    if (devices && devices.length > 0) {
      if (useFrontCamera.value) {
        const frontCamera = devices.find(device => 
          device.label.toLowerCase().includes('front') || 
          device.label.toLowerCase().includes('user')
        );
        if (frontCamera) return frontCamera.id;
      }
      
      const backCamera = devices.find(device => 
        device.label.toLowerCase().includes('back') || 
        device.label.toLowerCase().includes('environment')
      );
      
      return backCamera ? backCamera.id : devices[0].id;
    }
    
    return { facingMode: useFrontCamera.value ? "user" : "environment" };
  } catch (err) {
    console.error("Camera detection error:", err);
    return { facingMode: useFrontCamera.value ? "user" : "environment" };
  }
};

const handleScanResult = async (decodedText) => {
  console.log('Processing scan result:', decodedText);
  
  // Stop scanner first
  if (html5QrCode && isScannerActive) {
    await stopScanner();
  }
  
  result.value = decodedText;
  country.value = getCountryFromBarcode(decodedText);
  flag.value = getFlagEmoji(country.value);
  additionalInfo.value = getAdditionalInfo(country.value);
  scanningComplete.value = true;
  cameraActive.value = false;
  
  // Fetch product information
  await fetchProductInfo(decodedText);
};

const handleCameraError = (err) => {
  console.error('Camera error handled:', err);
  
  loading.value = false;
  cameraActive.value = false;
  isScannerActive = false;
  
  const errorMessage = err.toString();
  
  if (errorMessage.includes("NotAllowedError")) {
    error.value = "Camera access denied. Please allow camera permissions in your browser settings and refresh the page.";
  } else if (errorMessage.includes("NotFoundError")) {
    error.value = "No camera found on this device.";
  } else if (errorMessage.includes("NotSupportedError")) {
    error.value = "Your browser doesn't support camera access. Try Chrome, Firefox, or Safari on a mobile device or computer with camera.";
  } else if (errorMessage.includes("NotReadableError")) {
    error.value = "Camera is already in use by another application. Please close other camera apps and try again.";
  } else if (errorMessage.includes("OverconstrainedError")) {
    error.value = "Camera doesn't support the required constraints. Try switching cameras.";
  } else {
    error.value = "Failed to access camera. Please try again or check your camera permissions.";
  }
  
  // Clean up
  html5QrCode = null;
};

const restartScan = async () => {
  console.log('Restarting scan...');
  result.value = "";
  country.value = "";
  flag.value = "";
  additionalInfo.value = "";
  scanningComplete.value = false;
  error.value = "";
  productInfo.value = null;
  
  // Ensure scanner is fully stopped before restarting
  await stopScanner();
  await nextTick();
  await startScanner();
};

const resetToInitial = async () => {
  console.log('Resetting to initial state...');
  result.value = "";
  country.value = "";
  flag.value = "";
  additionalInfo.value = "";
  scanningComplete.value = false;
  cameraActive.value = false;
  error.value = "";
  productInfo.value = null;
  
  await stopScanner();
};

const toggleCamera = async () => {
  useFrontCamera.value = !useFrontCamera.value;
  await restartScan();
};

const retryCamera = () => {
  error.value = "";
  startScanner();
};

const copyResult = () => {
  let text = `Product Barcode: ${result.value}\nMade in: ${country.value} ${flag.value}`;
  
  if (productInfo.value && productInfo.value.title) {
    text += `\nProduct: ${productInfo.value.title}`;
    if (productInfo.value.brand) {
      text += `\nBrand: ${productInfo.value.brand}`;
    }
  }
  
  navigator.clipboard.writeText(text).then(() => {
    alert("Result copied to clipboard!");
  });
};

// Clean up on unmount
onUnmounted(async () => {
  console.log('Component unmounting - cleaning up scanner...');
  await stopScanner();
});
</script>

<style scoped>
/* Scanner Viewport Container - Isolated from Vue DOM manipulation */
.scanner-viewport-container {
  position: relative;
  width: 100%;
  max-width: 320px;
  height: 240px;
  margin: 0 auto;
  overflow: hidden;
  border-radius: 8px;
  background: #1a1a1a;
}

.scanner-viewport {
  width: 100%;
  height: 100%;
  position: relative;
}

/* Overlay elements that Vue controls */
.scanner-loading-overlay,
.scan-frame-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.scanner-loading-overlay {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.7);
  color: white;
  z-index: 10;
}

.scanner-loading-overlay p {
  margin: 1rem 0 0 0;
  color: white;
}

.scan-frame-overlay {
  display: flex;
  align-items: center;
  justify-content: center;
}

.scan-frame {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 200px;
  height: 120px;
  border: 2px solid rgba(255, 255, 255, 0.7);
  border-radius: 8px;
}

.scan-line {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: #ff4444;
  animation: scan 2s linear infinite;
}

.corner {
  position: absolute;
  width: 20px;
  height: 20px;
  border-color: #3498db;
  border-style: solid;
  border-width: 0;
}

.corner.top-left {
  top: -2px;
  left: -2px;
  border-top-width: 4px;
  border-left-width: 4px;
  border-top-left-radius: 8px;
}

.corner.top-right {
  top: -2px;
  right: -2px;
  border-top-width: 4px;
  border-right-width: 4px;
  border-top-right-radius: 8px;
}

.corner.bottom-left {
  bottom: -2px;
  left: -2px;
  border-bottom-width: 4px;
  border-left-width: 4px;
  border-bottom-left-radius: 8px;
}

.corner.bottom-right {
  bottom: -2px;
  right: -2px;
  border-bottom-width: 4px;
  border-right-width: 4px;
  border-bottom-right-radius: 8px;
}

/* Rest of the styles remain the same */
.loading-product {
  display: flex;
  justify-content: center;
  margin: 2rem 0;
}

.loading-card {
  background: white;
  border-radius: 12px;
  padding: 2rem;
  text-align: center;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  max-width: 400px;
  width: 100%;
}

.loading-card h3 {
  margin: 1rem 0 0.5rem 0;
  color: #2c3e50;
}

.loading-card p {
  color: #7f8c8d;
  margin: 0;
}

.product-info {
  display: flex;
  gap: 1rem;
  margin-bottom: 1.5rem;
  padding: 1rem;
  background: #f8f9fa;
  border-radius: 8px;
}

.product-image {
  flex-shrink: 0;
}

.product-image img {
  width: 80px;
  height: 80px;
  object-fit: cover;
  border-radius: 6px;
}

.product-details {
  flex: 1;
}

.product-title {
  margin: 0 0 0.5rem 0;
  font-size: 1.1rem;
  color: #2c3e50;
  font-weight: 600;
}

.product-brand, .product-category {
  margin: 0.25rem 0;
  font-size: 0.9rem;
  color: #5a6c7d;
}

.product-description {
  margin: 0.5rem 0 0 0;
  font-size: 0.85rem;
  color: #7f8c8d;
  line-height: 1.4;
}

.api-source {
  text-align: center;
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 1px solid #ecf0f1;
}

.api-source p {
  margin: 0;
  font-size: 0.8rem;
  color: #95a5a6;
  font-style: italic;
}

.scanner-container {
  max-width: 800px;
  margin: 0 auto;
  padding: 1rem;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
  color: #333;
}

.app-header {
  text-align: center;
  margin-bottom: 2rem;
}

.app-header h1 {
  font-size: 2rem;
  margin-bottom: 0.5rem;
  color: #2c3e50;
}
.app-header h3 {
  font-size: 1.2rem;
  margin-bottom: 0.5rem;
  color: #34495e;
}
.app-header img {
  margin-bottom: 0.5rem;
  border-radius: 40%;
} 
.subtitle {
  color: #7f8c8d;
  font-size: 1.1rem;
}

/* Initial State */
.initial-state {
  display: flex;
  justify-content: center;
  margin: 2rem 0;
}

.welcome-card {
  background: white;
  border-radius: 16px;
  padding: 2.5rem;
  text-align: center;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
  max-width: 400px;
  width: 100%;
}

.welcome-icon {
  font-size: 4rem;
  margin-bottom: 1rem;
}

.welcome-card h2 {
  margin: 0 0 1rem 0;
  color: #2c3e50;
}

.welcome-card p {
  color: #7f8c8d;
  margin-bottom: 2rem;
  line-height: 1.5;
}

.btn-large {
  padding: 1rem 2rem;
  font-size: 1.1rem;
}

/* Scanner Wrapper */
.scanner-wrapper {
  background: white;
  border-radius: 12px;
  padding: 1.5rem;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  margin-bottom: 1.5rem;
  position: relative;
}

.scanner-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.scanner-header h3 {
  margin: 0;
  color: #2c3e50;
}

.btn-small {
  padding: 0.5rem 1rem;
  font-size: 0.9rem;
}

.scanner-status {
  margin-bottom: 1rem;
  text-align: center;
}

.scanning-active {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  font-weight: 500;
  color: #27ae60;
}

.scanning-indicator {
  width: 12px;
  height: 12px;
  background-color: #2ecc71;
  border-radius: 50%;
  animation: pulse 2s infinite;
}

.scanner-viewport {
  position: relative;
  width: 100%;
  max-width: 320px;
  height: 240px;
  margin: 0 auto;
  overflow: hidden;
  border-radius: 8px;
  background: #1a1a1a;
}

.scan-frame {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 200px;
  height: 120px;
  border: 2px solid rgba(255, 255, 255, 0.7);
  border-radius: 8px;
}

.scan-line {
  position: absolute;
  top: 50%;
  left: 0;
  right: 0;
  height: 2px;
  background: #ff4444;
  animation: scan 2s linear infinite;
}

.corner {
  position: absolute;
  width: 20px;
  height: 20px;
  border-color: #3498db;
  border-style: solid;
  border-width: 0;
}

.corner.top-left {
  top: -2px;
  left: -2px;
  border-top-width: 4px;
  border-left-width: 4px;
  border-top-left-radius: 8px;
}

.corner.top-right {
  top: -2px;
  right: -2px;
  border-top-width: 4px;
  border-right-width: 4px;
  border-top-right-radius: 8px;
}

.corner.bottom-left {
  bottom: -2px;
  left: -2px;
  border-bottom-width: 4px;
  border-left-width: 4px;
  border-bottom-left-radius: 8px;
}

.corner.bottom-right {
  bottom: -2px;
  right: -2px;
  border-bottom-width: 4px;
  border-right-width: 4px;
  border-bottom-right-radius: 8px;
}

.scanner-actions {
  margin-top: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.camera-loading {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(255, 255, 255, 0.9);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
}

.camera-loading p {
  margin-top: 1rem;
  color: #7f8c8d;
}

/* Result Section */
.result-section {
  display: flex;
  justify-content: center;
  margin: 2rem 0;
}

.result-card {
  background: white;
  border-radius: 12px;
  padding: 1.5rem;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  width: 100%;
  max-width: 400px;
  border-left: 4px solid #3498db;
}

/* Error State */
.error-state {
  display: flex;
  justify-content: center;
  margin: 2rem 0;
}

.error-card {
  background: #ffeaa7;
  border-radius: 12px;
  padding: 2rem;
  text-align: center;
  max-width: 400px;
  width: 100%;
  border-left: 4px solid #fdcb6e;
}

.error-icon {
  font-size: 3rem;
  margin-bottom: 1rem;
}

.error-card h3 {
  margin: 0 0 1rem 0;
  color: #e17055;
}

.error-card p {
  color: #5a6c7d;
  margin-bottom: 1.5rem;
}

.error-actions {
  display: flex;
  gap: 0.75rem;
  justify-content: center;
}

/* Instructions */
.instructions {
  background: white;
  border-radius: 12px;
  padding: 1.5rem;
  margin-top: 2rem;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.instructions h3 {
  margin: 0 0 1rem 0;
  color: #2c3e50;
  text-align: center;
}

.instruction-steps {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.step {
  display: flex;
  align-items: flex-start;
  gap: 1rem;
}

.step-number {
  background: #3498db;
  color: white;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.9rem;
  font-weight: bold;
  flex-shrink: 0;
}

.step p {
  margin: 0;
  color: #5a6c7d;
  line-height: 1.4;
}

/* Buttons */
.btn {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 6px;
  font-size: 1rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-primary {
  background: #3498db;
  color: white;
  margin: auto;
}

.btn-primary:hover:not(:disabled) {
  background: #2980b9;
}

.btn-secondary {
  background: #ecf0f1;
  color: #2c3e50;
}

.btn-secondary:hover:not(:disabled) {
  background: #dde4e6;
}

.btn-danger {
  background: #e74c3c;
  color: white;
}

.btn-danger:hover:not(:disabled) {
  background: #c0392b;
}

.btn-outline {
  background: transparent;
  color: #7f8c8d;
  border: 1px solid #bdc3c7;
}

.btn-outline:hover:not(:disabled) {
  background: #f8f9fa;
}

.app-footer {
  text-align: center;
  margin-top: 2rem;
  color: #95a5a6;
  font-size: 0.9rem;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

@keyframes pulse {
  0% { opacity: 1; }
  50% { opacity: 0.5; }
  100% { opacity: 1; }
}

@keyframes scan {
  0% { transform: translateY(-60px); }
  50% { transform: translateY(60px); }
  100% { transform: translateY(-60px); }
}

@media (max-width: 600px) {
  .scanner-container {
    padding: 0.5rem;
  }
  
  .welcome-card, .scanner-wrapper, .result-card, .error-card {
    padding: 1.5rem;
  }
  
  .scanner-actions, .result-actions, .error-actions {
    flex-direction: column;
  }
  
  .instruction-steps {
    gap: 1.5rem;
  }
  
  .step {
    flex-direction: column;
    text-align: center;
    gap: 0.5rem;
  }
}

@keyframes scan {
  0% { transform: translateY(-60px); }
  50% { transform: translateY(60px); }
  100% { transform: translateY(-60px); }
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.spinner-large {
  width: 40px;
  height: 40px;
  border: 4px solid rgba(255, 255, 255, 0.3);
  border-top: 4px solid #3498db;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin: 0 auto;
}
</style>