const STORAGE_KEY = "pacoGoldfishState";
const MAX_HEALTH = 100;
const STARTING_SIZE = 40;
const MAX_RECOVERY_DAYS = 5;

const defaultState = {
  name: "Paco",
  size: STARTING_SIZE,
  health: MAX_HEALTH,
  mood: "happy",
  colorLevel: 100,
  lastFedDate: null,
  lastCleanDate: null,
  lastMedicineDate: null,
  lastGrowthDate: null,
  lastNeglectCheckDate: null,
  lastRecoveryDate: null,
  sick: false,
  recoveryDays: 0,
  critical: false
};

let paco = loadState();

const elements = {
  tank: document.getElementById("tank"),
  fish: document.getElementById("pacoFish"),
  messageBox: document.getElementById("messageBox"),
  sizeStat: document.getElementById("sizeStat"),
  healthStat: document.getElementById("healthStat"),
  hungerStat: document.getElementById("hungerStat"),
  moodStat: document.getElementById("moodStat"),
  careStateStat: document.getElementById("careStateStat"),
  recoveryStat: document.getElementById("recoveryStat"),
  feedButton: document.getElementById("feedButton"),
  cleanButton: document.getElementById("cleanButton"),
  medicineButton: document.getElementById("medicineButton"),
  checkButton: document.getElementById("checkButton"),
  resetButton: document.getElementById("resetButton")
};

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);

  if (!saved) {
    return { ...defaultState };
  }

  try {
    return { ...defaultState, ...JSON.parse(saved) };
  } catch (error) {
    console.warn("Paco's saved aquarium was reset because it could not be read.", error);
    return { ...defaultState };
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(paco));
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function daysBetween(dateString, fallbackDays = 0) {
  if (!dateString) {
    return fallbackDays;
  }

  const today = new Date(`${todayIso()}T00:00:00`);
  const pastDate = new Date(`${dateString}T00:00:00`);
  const millisecondsPerDay = 24 * 60 * 60 * 1000;

  return Math.max(0, Math.floor((today - pastDate) / millisecondsPerDay));
}

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function randomDailyGrowth() {
  return Math.floor(Math.random() * 3) + 1;
}

// Main daily check: when the page loads, real-world date differences update hunger,
// health, sickness, and possible growth without relying on background timers.
function applyDailyChanges() {
  const today = todayIso();
  const daysSinceFood = daysBetween(paco.lastFedDate, 0);

  if (paco.sick && paco.recoveryDays > 0 && paco.lastRecoveryDate && daysBetween(paco.lastRecoveryDate) > 1) {
    paco.recoveryDays = 0;
    paco.mood = "needs steady care";
  }

  if (paco.lastNeglectCheckDate !== today) {
    if (daysSinceFood >= 1 && daysSinceFood <= 2) {
      paco.health = clamp(paco.health - daysSinceFood * 4, 0, MAX_HEALTH);
      paco.mood = "hungry";
    }

    if (daysSinceFood >= 3) {
      paco.health = clamp(paco.health - daysSinceFood * 8, 0, MAX_HEALTH);
      paco.colorLevel = clamp(100 - daysSinceFood * 9, 35, 100);
      paco.mood = "sad";
    }

    if (daysSinceFood > 5) {
      paco.sick = true;
      paco.critical = daysSinceFood > 8;
      paco.health = paco.critical ? 12 : clamp(paco.health, 18, 42);
      paco.colorLevel = paco.critical ? 35 : clamp(paco.colorLevel, 42, 62);
      paco.mood = paco.critical ? "critical but safe" : "sick";
    }

    paco.lastNeglectCheckDate = today;
  }

  tryDailyGrowth();
  saveState();
}

// Growth happens at most once per real-world day and only when Paco is healthy,
// recently fed, and not in a neglected or sick state.
function tryDailyGrowth() {
  const today = todayIso();
  const daysSinceFood = daysBetween(paco.lastFedDate, 99);

  if (paco.lastGrowthDate === today || paco.sick || paco.critical || daysSinceFood > 0 || paco.health < 70) {
    return 0;
  }

  const amount = randomDailyGrowth();
  paco.size += amount;
  paco.lastGrowthDate = today;
  return amount;
}

function getVisualState() {
  const daysSinceFood = daysBetween(paco.lastFedDate, 99);

  if (paco.critical) return "critical";
  if (paco.sick && paco.recoveryDays > 0) return "recovering";
  if (paco.sick) return "sick";
  if (daysSinceFood >= 3) return "neglected";
  if (daysSinceFood >= 1) return "hungry";
  return "healthy";
}

function getHungerText() {
  if (!paco.lastFedDate) return "Ready for first meal";

  const daysSinceFood = daysBetween(paco.lastFedDate);

  if (daysSinceFood === 0) return "Fed today";
  if (daysSinceFood === 1) return "Hungry: 1 day";
  return `Hungry: ${daysSinceFood} days`;
}

function getCareStateText() {
  const visualState = getVisualState();
  return visualState.charAt(0).toUpperCase() + visualState.slice(1);
}

function getRecoveryText() {
  if (!paco.sick) return "Not needed";
  return `${paco.recoveryDays}/${MAX_RECOVERY_DAYS} care days`;
}

function updateAppearance() {
  const visualState = getVisualState();
  const colorStrength = clamp(paco.colorLevel, 35, 100) / 100;
  const hue = 32 + (1 - colorStrength) * 10;
  const light = 56 + (1 - colorStrength) * 15;
  const darkLight = 44 + (1 - colorStrength) * 10;

  elements.tank.className = `tank ${visualState}`;
  elements.fish.style.setProperty("--fish-size", `${paco.size}px`);
  elements.fish.style.setProperty("--fish-color", `hsl(${hue} 100% ${light}%)`);
  elements.fish.style.setProperty("--fish-dark", `hsl(${hue - 9} 89% ${darkLight}%)`);
  elements.fish.style.setProperty("--saturation", colorStrength.toString());
}

function render(message) {
  updateAppearance();

  elements.sizeStat.textContent = `${paco.size} px`;
  elements.healthStat.textContent = `${Math.round(paco.health)}%`;
  elements.hungerStat.textContent = getHungerText();
  elements.moodStat.textContent = paco.mood.charAt(0).toUpperCase() + paco.mood.slice(1);
  elements.careStateStat.textContent = getCareStateText();
  elements.recoveryStat.textContent = getRecoveryText();

  if (message) {
    elements.messageBox.textContent = message;
  }
}

function alreadyDid(actionDate) {
  return actionDate === todayIso();
}

// Feeding is a daily action. It restores some health, may trigger the day's growth,
// and counts as one part of sick-day recovery when paired with clean water and medicine.
function feedPaco() {
  if (alreadyDid(paco.lastFedDate)) {
    render("Paco already ate today. One gentle meal a day keeps his tummy happy!");
    return;
  }

  paco.lastFedDate = todayIso();
  paco.health = clamp(paco.health + 12, 0, MAX_HEALTH);
  paco.colorLevel = clamp(paco.colorLevel + 8, 35, 100);
  paco.mood = paco.sick ? "hopeful" : "happy";

  const growth = tryDailyGrowth();
  updateRecoveryProgress();
  saveState();

  const growthMessage = growth > 0 ? ` Paco grew ${growth} px today!` : "";
  render(`Yum! Paco enjoyed his flakes.${growthMessage}`);
}

function cleanTank() {
  if (alreadyDid(paco.lastCleanDate)) {
    render("The tank is already sparkling today. Paco loves the clean water!");
    return;
  }

  paco.lastCleanDate = todayIso();
  paco.health = clamp(paco.health + 8, 0, MAX_HEALTH);
  paco.colorLevel = clamp(paco.colorLevel + 6, 35, 100);
  paco.mood = paco.sick ? "resting" : "cheerful";

  updateRecoveryProgress();
  saveState();
  render("Splash! Paco's tank is clean and bright.");
}

function giveMedicine() {
  if (!paco.sick) {
    render("Paco does not need medicine right now. Keep feeding and cleaning daily!");
    return;
  }

  if (alreadyDid(paco.lastMedicineDate)) {
    render("Paco already had medicine today. Come back tomorrow for the next dose.");
    return;
  }

  paco.lastMedicineDate = todayIso();
  paco.health = clamp(paco.health + 10, 0, MAX_HEALTH);
  paco.colorLevel = clamp(paco.colorLevel + 7, 35, 100);
  paco.mood = "recovering";

  updateRecoveryProgress();
  saveState();
  render("Paco took his medicine bravely. Full recovery needs food, medicine, and clean water for 5 care days.");
}

// Sick recovery advances once per day only after all three daily care actions are done.
// Appearance improves immediately because each recovery day raises health and colorLevel.
function updateRecoveryProgress() {
  const today = todayIso();
  const completedFullCareToday = paco.lastFedDate === today && paco.lastCleanDate === today && paco.lastMedicineDate === today;

  if (!paco.sick || !completedFullCareToday || paco.lastRecoveryDate === today) {
    return;
  }

  paco.recoveryDays = clamp(paco.recoveryDays + 1, 0, MAX_RECOVERY_DAYS);
  paco.lastRecoveryDate = today;
  paco.health = clamp(paco.health + 8, 0, MAX_HEALTH);
  paco.colorLevel = clamp(paco.colorLevel + 10, 35, 100);
  paco.critical = false;

  if (paco.recoveryDays >= MAX_RECOVERY_DAYS) {
    paco.sick = false;
    paco.critical = false;
    paco.recoveryDays = 0;
    paco.health = clamp(Math.max(paco.health, 82), 0, MAX_HEALTH);
    paco.colorLevel = clamp(Math.max(paco.colorLevel, 90), 35, 100);
    paco.mood = "healthy again";
  }
}

function checkHealth() {
  const state = getVisualState();
  const messages = {
    healthy: "Paco looks bright, round, and playful. Great care!",
    hungry: "Paco is getting hungry. A daily meal will help him keep growing.",
    neglected: "Paco looks pale and sad. Feed him today and clean his tank.",
    sick: "Paco is sick but safe. He needs medicine, food, and clean water for 5 care days.",
    recovering: `Paco is recovering! Progress: ${paco.recoveryDays}/${MAX_RECOVERY_DAYS} care days.`,
    critical: "Paco is critically sick, but he will not die. Start daily food, medicine, and clean water to help him recover."
  };

  render(messages[state]);
}

function resetGame() {
  const confirmed = window.confirm("Reset Paco's aquarium and start over?");

  if (!confirmed) {
    return;
  }

  paco = { ...defaultState };
  saveState();
  render("Paco's aquarium has been reset. Welcome back, tiny Paco!");
}

elements.feedButton.addEventListener("click", feedPaco);
elements.cleanButton.addEventListener("click", cleanTank);
elements.medicineButton.addEventListener("click", giveMedicine);
elements.checkButton.addEventListener("click", checkHealth);
elements.resetButton.addEventListener("click", resetGame);

applyDailyChanges();
render("Paco is waiting for today's care. Everything is saved in this browser with localStorage.");
