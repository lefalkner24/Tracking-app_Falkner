/* ========================================
   Essentracker - Main Application Logic
   ======================================== */

// ========================================
// Constants & Configuration
// ========================================

const STORAGE_KEYS = {
  PROFILE: 'essentracker_profile',
  MEALS: 'essentracker_meals_',
  HISTORY: 'essentracker_history',
  API_KEY: 'essentracker_api_key',
  ONBOARDING_COMPLETE: 'essentracker_onboarding_complete'
};

const ACTIVITY_MULTIPLIERS = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very: 1.725
};

const GOAL_ADJUSTMENTS = {
  lose: -500,
  maintain: 0,
  gain: 300
};

// Protein & Fett Faktoren pro kg Körpergewicht je nach Ziel
const PROTEIN_PER_KG = {
  lose: 2.0,
  maintain: 1.8,
  gain: 2.0
};

const FAT_PER_KG = 0.9; // konstant für alle Ziele

const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

// ========================================
// State Management
// ========================================

let state = {
  profile: null,
  meals: [],
  currentDate: getTodayString(),
  apiKey: '',
  deleteTargetId: null
};

// ========================================
// Utility Functions
// ========================================

function getTodayString() {
  const now = new Date();
  return now.toISOString().split('T')[0];
}

function formatTime(dateString) {
  const date = new Date(dateString);
  return date.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}

function formatDate(dateString) {
  const date = new Date(dateString + 'T00:00:00');
  return date.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatDateShort(dateString) {
  const date = new Date(dateString + 'T00:00:00');
  return date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span class="toast-message">${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = 'toastIn 0.3s cubic-bezier(0.4, 0, 0.2, 1) reverse';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

function debounce(fn, delay) {
  let timeoutId;
  return (...args) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}

// ========================================
// Calculations (Mifflin-St. Jeor)
// ========================================

function calculateBMR(profile) {
  const { gender, weight, height, age } = profile;

  if (gender === 'male') {
    return 10 * weight + 6.25 * height - 5 * age + 5;
  } else {
    return 10 * weight + 6.25 * height - 5 * age - 161;
  }
}

function calculateTDEE(bmr, activity) {
  return Math.round(bmr * ACTIVITY_MULTIPLIERS[activity]);
}

function calculateTargets(profile) {
  const bmr = calculateBMR(profile);
  const tdee = calculateTDEE(bmr, profile.activity);
  const calculatedCalories = Math.round(tdee + GOAL_ADJUSTMENTS[profile.goal]);

  // Protein & Fett basierend auf Körpergewicht
  const proteinPerKg = PROTEIN_PER_KG[profile.goal] || 1.8;
  const calculatedProtein = Math.round(profile.weight * proteinPerKg);
  const calculatedFat = Math.round(profile.weight * FAT_PER_KG);

  // Kohlenhydrate aus verbleibenden Kalorien
  const proteinCalories = calculatedProtein * 4;
  const fatCalories = calculatedFat * 9;
  const remainingCalories = calculatedCalories - proteinCalories - fatCalories;
  const calculatedCarbs = Math.max(0, Math.round(remainingCalories / 4));

  // Manual overrides take precedence
  const calories = profile.overrideCalories ?? calculatedCalories;
  const protein = profile.overrideProtein ?? calculatedProtein;
  const fat = profile.overrideFat ?? calculatedFat;

  // If carbs overridden, use it; otherwise recalculate from remaining calories
  let carbs;
  if (profile.overrideCarbs !== null && profile.overrideCarbs !== undefined) {
    carbs = profile.overrideCarbs;
  } else {
    const usedProteinCalories = protein * 4;
    const usedFatCalories = fat * 9;
    const remaining = calories - usedProteinCalories - usedFatCalories;
    carbs = Math.max(0, Math.round(remaining / 4));
  }

  return { calories, protein, carbs, fat };
}

// ========================================
// Storage Functions
// ========================================

function loadProfile() {
  const stored = localStorage.getItem(STORAGE_KEYS.PROFILE);
  if (stored) {
    state.profile = JSON.parse(stored);
  }
  const apiKey = localStorage.getItem(STORAGE_KEYS.API_KEY);
  if (apiKey) {
    state.apiKey = apiKey;
  }
}

function saveProfile(profile) {
  // Handle manual overrides
  const overrideCalories = document.getElementById('override-calories')?.value;
  const overrideProtein = document.getElementById('override-protein')?.value;
  const overrideCarbs = document.getElementById('override-carbs')?.value;
  const overrideFat = document.getElementById('override-fat')?.value;

  profile.overrideCalories = overrideCalories ? parseInt(overrideCalories) : null;
  profile.overrideProtein = overrideProtein ? parseInt(overrideProtein) : null;
  profile.overrideCarbs = overrideCarbs ? parseInt(overrideCarbs) : null;
  profile.overrideFat = overrideFat ? parseInt(overrideFat) : null;

  state.profile = profile;
  localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(profile));
  if (profile.apiKey !== undefined) {
    state.apiKey = profile.apiKey;
    localStorage.setItem(STORAGE_KEYS.API_KEY, profile.apiKey);
  }
}

function loadMeals(date = state.currentDate) {
  const stored = localStorage.getItem(STORAGE_KEYS.MEALS + date);
  state.meals = stored ? JSON.parse(stored) : [];
  return state.meals;
}

function saveMeals(date = state.currentDate) {
  localStorage.setItem(STORAGE_KEYS.MEALS + date, JSON.stringify(state.meals));

  // Update history index
  updateHistoryIndex(date);
}

function updateHistoryIndex(date) {
  let history = JSON.parse(localStorage.getItem(STORAGE_KEYS.HISTORY) || '[]');
  if (!history.includes(date)) {
    history.unshift(date);
    // Keep only last 90 days
    history = history.slice(0, 90);
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(history));
  }
}

function loadHistoryIndex() {
  return JSON.parse(localStorage.getItem(STORAGE_KEYS.HISTORY) || '[]');
}

function deleteMeal(mealId) {
  state.meals = state.meals.filter(m => m.id !== mealId);
  saveMeals();
}

function clearAllData() {
  localStorage.clear();
  state = {
    profile: null,
    meals: [],
    currentDate: getTodayString(),
    apiKey: '',
    deleteTargetId: null
  };
}

// ========================================
// Midnight Reset Check
// ========================================

function checkMidnightReset() {
  const today = getTodayString();
  if (today !== state.currentDate) {
    state.currentDate = today;
    loadMeals(today);
    renderDashboard();
    renderHistory();
  }
}

// Check every minute
setInterval(checkMidnightReset, 60000);

// ========================================
// UI Rendering
// ========================================

function renderDashboard() {
  if (!state.profile) return;

  const targets = calculateTargets(state.profile);
  const totals = calculateTotals();

  // Update progress rings
  updateProgressRing('calories', totals.calories, targets.calories);
  updateProgressRing('protein', totals.protein, targets.protein);
  updateProgressRing('carbs', totals.carbs, targets.carbs);
  updateProgressRing('fat', totals.fat, targets.fat);

  // Update remaining labels
  document.getElementById('calories-remaining').textContent = `${Math.max(0, targets.calories - totals.calories)} kcal`;
  document.getElementById('protein-remaining').textContent = `${Math.max(0, targets.protein - totals.protein)} g`;
  document.getElementById('carbs-remaining').textContent = `${Math.max(0, targets.carbs - totals.carbs)} g`;
  document.getElementById('fat-remaining').textContent = `${Math.max(0, targets.fat - totals.fat)} g`;

  // Render meals list
  renderMealsList();
}

function calculateTotals() {
  return state.meals.reduce((acc, meal) => {
    acc.calories += meal.calories || 0;
    acc.protein += meal.protein || 0;
    acc.carbs += meal.carbs || 0;
    acc.fat += meal.fat || 0;
    return acc;
  }, { calories: 0, protein: 0, carbs: 0, fat: 0 });
}

function updateProgressRing(nutrient, current, target) {
  const eatenEl = document.getElementById(`${nutrient}-eaten`);
  const targetEl = document.getElementById(`${nutrient}-target`);
  const fillEl = document.querySelector(`[data-nutrient="${nutrient}"] .progress-ring-fill`);

  if (!eatenEl || !targetEl || !fillEl) return;

  eatenEl.textContent = Math.round(current);
  targetEl.textContent = target;

  const circumference = 2 * Math.PI * 54; // 339.29
  const progress = Math.min(current / target, 1);
  const offset = circumference * (1 - progress);

  fillEl.style.strokeDashoffset = offset;
}

function renderMealsList() {
  const list = document.getElementById('meals-list');

  if (state.meals.length === 0) {
    list.innerHTML = `
      <li class="empty-state">
        <p>Noch keine Mahlzeiten heute</p>
        <p class="empty-hint">Tippe auf + Mahlzeit um zu starten</p>
      </li>
    `;
    return;
  }

  // Sort by time (newest first)
  const sortedMeals = [...state.meals].sort((a, b) =>
    new Date(b.timestamp) - new Date(a.timestamp)
  );

  list.innerHTML = sortedMeals.map(meal => `
    <li class="meal-item" data-id="${meal.id}">
      <div class="meal-info">
        <div class="meal-header">
          <span class="meal-time">${formatTime(meal.timestamp)}</span>
          <span class="meal-name">${escapeHtml(meal.name)}</span>
        </div>
        <div class="meal-nutrients">
          <span class="nutrient-badge calories">${meal.calories} kcal</span>
          <span class="nutrient-badge protein">${meal.protein}g P</span>
          <span class="nutrient-badge carbs">${meal.carbs}g KH</span>
          <span class="nutrient-badge fat">${meal.fat}g F</span>
        </div>
      </div>
      <button class="meal-delete" data-id="${meal.id}" aria-label="Löschen">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="3 6 5 6 21 6"></polyline>
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
        </svg>
      </button>
    </li>
  `).join('');

  // Add delete listeners
  list.querySelectorAll('.meal-delete').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const mealId = btn.dataset.id;
      showDeleteConfirm(mealId);
    });
  });
}

function renderHistory() {
  const list = document.getElementById('history-list');
  const historyDates = loadHistoryIndex();

  if (historyDates.length === 0) {
    list.innerHTML = `
      <li class="empty-state">
        <p>Keine Einträge vorhanden</p>
      </li>
    `;
    return;
  }

  list.innerHTML = historyDates.map(date => {
    const meals = JSON.parse(localStorage.getItem(STORAGE_KEYS.MEALS + date) || '[]');
    const totals = meals.reduce((acc, meal) => {
      acc.calories += meal.calories || 0;
      acc.protein += meal.protein || 0;
      acc.carbs += meal.carbs || 0;
      acc.fat += meal.fat || 0;
      return acc;
    }, { calories: 0, protein: 0, carbs: 0, fat: 0 });

    const isToday = date === state.currentDate;

    return `
      <li class="history-day${isToday ? ' today' : ''}">
        <div class="history-day-header">
          <span class="history-date">${formatDate(date)}${isToday ? ' (Heute)' : ''}</span>
          <div class="history-day-summary">
            <span>${totals.calories} kcal</span>
            <span>${totals.protein}g P</span>
            <span>${totals.carbs}g KH</span>
            <span>${totals.fat}g F</span>
          </div>
        </div>
        <div class="history-meals">
          ${meals.length === 0 ? '<p style="padding: var(--spacing-md); color: var(--text-muted); text-align: center;">Keine Mahlzeiten</p>' : meals.map(meal => `
            <div class="history-meal">
              <div class="history-meal-info">
                <span class="history-meal-time">${formatTime(meal.timestamp)}</span>
                <span class="history-meal-name">${escapeHtml(meal.name)}</span>
              </div>
              <div class="history-meal-nutrients">
                <span>${meal.calories} kcal</span>
                <span>${meal.protein}g P</span>
                <span>${meal.carbs}g KH</span>
                <span>${meal.fat}g F</span>
              </div>
            </div>
          `).join('')}
        </div>
      </li>
    `;
  }).join('');
}

function renderSettings() {
  if (!state.profile) return;

  document.getElementById('settings-gender').value = state.profile.gender;
  document.getElementById('settings-age').value = state.profile.age;
  document.getElementById('settings-height').value = state.profile.height;
  document.getElementById('settings-weight').value = state.profile.weight;
  document.getElementById('settings-goal').value = state.profile.goal;
  document.getElementById('settings-activity').value = state.profile.activity;
  document.getElementById('settings-api-key').value = state.apiKey;

  // Override values
  document.getElementById('override-calories').value = state.profile.overrideCalories || '';
  document.getElementById('override-protein').value = state.profile.overrideProtein || '';
  document.getElementById('override-carbs').value = state.profile.overrideCarbs || '';
  document.getElementById('override-fat').value = state.profile.overrideFat || '';

  updateSettingsTargets();
}

function updateSettingsTargets() {
  const profile = {
    gender: document.getElementById('settings-gender').value,
    age: parseInt(document.getElementById('settings-age').value) || 0,
    height: parseInt(document.getElementById('settings-height').value) || 0,
    weight: parseFloat(document.getElementById('settings-weight').value) || 0,
    goal: document.getElementById('settings-goal').value,
    activity: document.getElementById('settings-activity').value
  };

  if (profile.age && profile.height && profile.weight) {
    const targets = calculateTargets(profile);
    document.getElementById('target-calories').textContent = targets.calories;
    document.getElementById('target-protein').textContent = targets.protein;
    document.getElementById('target-carbs').textContent = targets.carbs;
    document.getElementById('target-fat').textContent = targets.fat;
  }
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ========================================
// Screen Navigation
// ========================================

function showScreen(screenId) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(screenId).classList.add('active');

  // Update bottom nav
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.screen === screenId.replace('-screen', ''));
  });

  // Render screen-specific content
  if (screenId === 'dashboard-screen') {
    renderDashboard();
  } else if (screenId === 'history-screen') {
    renderHistory();
  }
}

// ========================================
// Modal Management
// ========================================

function showModal(modalId) {
  document.getElementById(modalId).classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function hideModal(modalId) {
  document.getElementById(modalId).classList.add('hidden');
  document.body.style.overflow = '';

  // Reset forms
  if (modalId === 'add-meal-modal') {
    resetAddMealModal();
  }
}

function resetAddMealModal() {
  // Reset tabs
  document.querySelectorAll('#add-meal-modal .tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === 'photo');
  });
  document.querySelectorAll('#add-meal-modal .tab-panel').forEach(panel => {
    panel.classList.toggle('active', panel.dataset.tab === 'photo');
  });

  // Reset photo input
  document.getElementById('photo-input').value = '';
  document.getElementById('camera-btn').classList.remove('hidden');
  document.getElementById('photo-preview').classList.add('hidden');
  document.getElementById('ai-result').classList.add('hidden');
  document.getElementById('ai-loading').classList.add('hidden');
  document.getElementById('ai-error').classList.add('hidden');

  // Reset manual form
  document.getElementById('manual-form').reset();
}

function showDeleteConfirm(mealId) {
  state.deleteTargetId = mealId;
  showModal('delete-modal');
}

// ========================================
// AI Photo Recognition (Gemini API)
// ========================================

async function analyzeFoodImage(imageBase64) {
  if (!state.apiKey) {
    throw new Error('Kein API Key konfiguriert. Bitte in den Einstellungen hinterlegen.');
  }

  const prompt = `Analysiere dieses Essens-Foto und schätze die Nährwerte.
Antworte AUSSCHLIESSLICH als valides JSON im folgenden Format (keine zusätzlichen Texte):
{
  "name": "Kurzer deutscher Name des Gerichts",
  "portion": "Geschätzte Portionsgröße (z.B. 'ca. 350g')",
  "calories": Anzahl als Integer,
  "protein": Gramm als Zahl mit einer Nachkommastelle,
  "carbs": Gramm als Zahl mit einer Nachkommastelle,
  "fat": Gramm als Zahl mit einer Nachkommastelle
}

Wichtig:
- Alle Werte realistisch für die gezeigte Portion schätzen
- Deutscher Name für das Gericht
- Nur das JSON-Objekt zurückgeben`;

  const requestBody = {
    contents: [{
      parts: [
        { text: prompt },
        {
          inline_data: {
            mime_type: 'image/jpeg',
            data: imageBase64
          }
        }
      ]
    }],
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 500,
      responseMimeType: 'application/json'
    }
  };

  const response = await fetch(`${GEMINI_API_URL}?key=${state.apiKey}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(requestBody)
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error?.message || `API Error: ${response.status}`);
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!text) {
    throw new Error('Keine Antwort von der KI erhalten');
  }

  try {
    return JSON.parse(text);
  } catch (e) {
    // Try to extract JSON from markdown code block
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      return JSON.parse(match[0]);
    }
    throw new Error('Ungültiges Antwortformat von der KI');
  }
}

function compressImage(file, maxWidth = 1024, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();

    img.onload = () => {
      let { width, height } = img;

      if (width > maxWidth) {
        height = (height * maxWidth) / width;
        width = maxWidth;
      }

      canvas.width = width;
      canvas.height = height;
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(blob => {
        if (blob) {
          const reader = new FileReader();
          reader.onload = () => {
            const base64 = reader.result.split(',')[1];
            resolve(base64);
          };
          reader.readAsDataURL(blob);
        } else {
          reject(new Error('Bildkompression fehlgeschlagen'));
        }
      }, 'image/jpeg', quality);
    };

    img.onerror = () => reject(new Error('Bild konnte nicht geladen werden'));
    img.src = URL.createObjectURL(file);
  });
}

// ========================================
// Event Handlers
// ========================================

function setupEventListeners() {
  // Onboarding Form
  document.getElementById('onboarding-form').addEventListener('submit', async (e) => {
    e.preventDefault();

    const profile = {
      gender: document.getElementById('gender').value,
      age: parseInt(document.getElementById('age').value),
      height: parseInt(document.getElementById('height').value),
      weight: parseFloat(document.getElementById('weight').value),
      goal: document.getElementById('goal').value,
      activity: document.getElementById('activity').value,
      apiKey: document.getElementById('api-key').value || ''
    };

    // Validation
    if (!profile.gender || !profile.age || !profile.height || !profile.weight || !profile.goal || !profile.activity) {
      showToast('Bitte fülle alle Pflichtfelder aus', 'error');
      return;
    }

    saveProfile(profile);
    localStorage.setItem(STORAGE_KEYS.ONBOARDING_COMPLETE, 'true');
    loadMeals();
    showScreen('dashboard-screen');
    showToast('Profil erstellt! Willkommen bei Essentracker', 'success');
  });

  // Settings Button
  document.getElementById('settings-btn').addEventListener('click', () => {
    renderSettings();
    showModal('settings-modal');
  });

  document.getElementById('settings-btn-history').addEventListener('click', () => {
    renderSettings();
    showModal('settings-modal');
  });

  // Settings Form
  document.getElementById('settings-form').addEventListener('submit', (e) => {
    e.preventDefault();

    const profile = {
      gender: document.getElementById('settings-gender').value,
      age: parseInt(document.getElementById('settings-age').value),
      height: parseInt(document.getElementById('settings-height').value),
      weight: parseFloat(document.getElementById('settings-weight').value),
      goal: document.getElementById('settings-goal').value,
      activity: document.getElementById('settings-activity').value,
      apiKey: document.getElementById('settings-api-key').value
    };

    saveProfile(profile);
    hideModal('settings-modal');
    renderDashboard();
    showToast('Einstellungen gespeichert', 'success');
  });

  // Live update targets in settings
  ['settings-gender', 'settings-age', 'settings-height', 'settings-weight', 'settings-goal', 'settings-activity'].forEach(id => {
    document.getElementById(id).addEventListener('change', updateSettingsTargets);
    document.getElementById(id).addEventListener('input', debounce(updateSettingsTargets, 300));
  });

  // Override fields live update
  ['override-calories', 'override-protein', 'override-carbs', 'override-fat'].forEach(id => {
    document.getElementById(id).addEventListener('input', debounce(updateSettingsTargets, 300));
  });

  // Reset Data
  document.getElementById('reset-data-btn').addEventListener('click', () => {
    if (confirm('Wirklich ALLE Daten löschen? Diese Aktion kann nicht rückgängig gemacht werden.')) {
      clearAllData();
      hideModal('settings-modal');
      showScreen('onboarding-screen');
      showToast('Alle Daten gelöscht', 'info');
    }
  });

  // Add Meal Button
  document.getElementById('add-meal-btn').addEventListener('click', () => {
    showModal('add-meal-modal');
  });

  // Modal Close Buttons
  document.querySelectorAll('.modal-close, .modal-backdrop').forEach(el => {
    el.addEventListener('click', (e) => {
      if (e.target === el || el.classList.contains('modal-close') || el.classList.contains('modal-backdrop')) {
        const modal = el.closest('.modal');
        if (modal) hideModal(modal.id);
      }
    });
  });

  // Tab Switching
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.dataset.tab === tab));
    });
  });

  // Camera / Photo Input
  document.getElementById('camera-btn').addEventListener('click', () => {
    document.getElementById('photo-input').click();
  });

  document.getElementById('photo-input').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!state.apiKey) {
      showToast('Bitte zuerst API Key in den Einstellungen hinterlegen', 'error');
      hideModal('add-meal-modal');
      renderSettings();
      showModal('settings-modal');
      return;
    }

    // Show preview
    const previewImg = document.getElementById('preview-img');
    previewImg.src = URL.createObjectURL(file);
    document.getElementById('camera-btn').classList.add('hidden');
    document.getElementById('photo-preview').classList.remove('hidden');

    // Analyze
    document.getElementById('ai-loading').classList.remove('hidden');

    try {
      const base64 = await compressImage(file);
      const result = await analyzeFoodImage(base64);

      document.getElementById('ai-loading').classList.add('hidden');
      document.getElementById('ai-result').classList.remove('hidden');

      document.getElementById('ai-name').value = result.name || '';
      document.getElementById('ai-calories').value = result.calories || 0;
      document.getElementById('ai-protein').value = result.protein || 0;
      document.getElementById('ai-carbs').value = result.carbs || 0;
      document.getElementById('ai-fat').value = result.fat || 0;

    } catch (error) {
      document.getElementById('ai-loading').classList.add('hidden');
      document.getElementById('ai-error').classList.remove('hidden');
      document.getElementById('ai-error-message').textContent = error.message;
    }
  });

  // Retake Photo
  document.getElementById('retake-btn').addEventListener('click', () => {
    document.getElementById('photo-input').value = '';
    document.getElementById('camera-btn').classList.remove('hidden');
    document.getElementById('photo-preview').classList.add('hidden');
    document.getElementById('ai-result').classList.add('hidden');
    document.getElementById('ai-error').classList.add('hidden');
  });

  // AI Retry
  document.getElementById('ai-retry').addEventListener('click', () => {
    document.getElementById('photo-input').value = '';
    document.getElementById('camera-btn').classList.remove('hidden');
    document.getElementById('photo-preview').classList.add('hidden');
    document.getElementById('ai-result').classList.add('hidden');
    document.getElementById('ai-error').classList.add('hidden');
  });

  document.getElementById('ai-error-retry').addEventListener('click', () => {
    document.getElementById('ai-error').classList.add('hidden');
    document.getElementById('camera-btn').classList.remove('hidden');
    document.getElementById('photo-preview').classList.add('hidden');
  });

  // AI Save
  document.getElementById('ai-save').addEventListener('click', () => {
    const meal = {
      id: generateId(),
      name: document.getElementById('ai-name').value || 'Unbekannt',
      calories: parseInt(document.getElementById('ai-calories').value) || 0,
      protein: parseFloat(document.getElementById('ai-protein').value) || 0,
      carbs: parseFloat(document.getElementById('ai-carbs').value) || 0,
      fat: parseFloat(document.getElementById('ai-fat').value) || 0,
      timestamp: new Date().toISOString(),
      source: 'ai'
    };

    state.meals.push(meal);
    saveMeals();
    hideModal('add-meal-modal');
    renderDashboard();
    showToast(`${meal.name} hinzugefügt`, 'success');
  });

  // Manual Form
  document.getElementById('manual-form').addEventListener('submit', (e) => {
    e.preventDefault();

    const meal = {
      id: generateId(),
      name: document.getElementById('manual-name').value,
      calories: parseInt(document.getElementById('manual-calories').value) || 0,
      protein: parseFloat(document.getElementById('manual-protein').value) || 0,
      carbs: parseFloat(document.getElementById('manual-carbs').value) || 0,
      fat: parseFloat(document.getElementById('manual-fat').value) || 0,
      timestamp: new Date().toISOString(),
      source: 'manual'
    };

    state.meals.push(meal);
    saveMeals();
    hideModal('add-meal-modal');
    renderDashboard();
    showToast(`${meal.name} hinzugefügt`, 'success');
  });

  // Delete Confirm
  document.getElementById('confirm-cancel').addEventListener('click', () => {
    state.deleteTargetId = null;
    hideModal('delete-modal');
  });

  document.getElementById('confirm-delete').addEventListener('click', () => {
    if (state.deleteTargetId) {
      const meal = state.meals.find(m => m.id === state.deleteTargetId);
      deleteMeal(state.deleteTargetId);
      renderDashboard();
      if (meal) showToast(`${meal.name} gelöscht`, 'success');
    }
    state.deleteTargetId = null;
    hideModal('delete-modal');
  });

  // Bottom Navigation
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => {
      showScreen(`${btn.dataset.screen}-screen`);
    });
  });

  // Keyboard: Escape to close modals
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal:not(.hidden)').forEach(modal => {
        hideModal(modal.id);
      });
    }
  });
}

// ========================================
// Initialization
// ========================================

function init() {
  loadProfile();

  const onboardingComplete = localStorage.getItem(STORAGE_KEYS.ONBOARDING_COMPLETE);

  if (onboardingComplete && state.profile) {
    state.currentDate = getTodayString();
    loadMeals();
    showScreen('dashboard-screen');
  } else {
    showScreen('onboarding-screen');
  }

  setupEventListeners();

  // Listen for storage changes (e.g., from another tab)
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEYS.PROFILE) {
      loadProfile();
      renderDashboard();
      renderSettings();
    } else if (e.key?.startsWith(STORAGE_KEYS.MEALS)) {
      loadMeals();
      renderDashboard();
      renderHistory();
    }
  });
}

// Start the app
init();