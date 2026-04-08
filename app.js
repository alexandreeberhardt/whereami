const cities = ["Boston", "London", "Montreal", "Paris", "Quebec"];
const roundLimit = 20;
const minImageIndex = 100;
const maxImageIndex = 199;
const deckStorageKey = "ou-suis-je-photos-deck-v1";
const leaderboardApiUrl = "/api/leaderboard";
const maxLeaderboardEntries = 10;
let fallbackLeaderboard = [];

const state = {
  round: 1,
  answered: 0,
  correct: 0,
  score: 0,
  streak: 0,
  currentCity: "",
  currentPath: "",
  scoreSubmitted: false,
};

const scoreEl = document.querySelector("#score");
const roundEl = document.querySelector("#round");
const roundLimitEl = document.querySelector("#round-limit");
const streakEl = document.querySelector("#streak");
const accuracyEl = document.querySelector("#accuracy");
const imageEl = document.querySelector("#city-image");
const loadingEl = document.querySelector("#loading");
const feedbackEl = document.querySelector("#feedback");
const choicesEl = document.querySelector("#choices");
const nextButton = document.querySelector("#next-button");
const endCard = document.querySelector("#end-card");
const finalTitle = document.querySelector("#final-title");
const finalCopy = document.querySelector("#final-copy");
const scoreForm = document.querySelector("#score-form");
const playerNameInput = document.querySelector("#player-name");
const saveScoreButton = document.querySelector("#save-score-button");
const scoreSaveFeedback = document.querySelector("#score-save-feedback");
const restartButton = document.querySelector("#restart-button");
const leaderboardList = document.querySelector("#leaderboard-list");
const emptyLeaderboard = document.querySelector("#empty-leaderboard");

function padImageIndex(value) {
  return String(value).padStart(5, "0");
}

function shuffle(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

function buildImageDeck() {
  const paths = [];
  cities.forEach((city) => {
    for (let index = minImageIndex; index <= maxImageIndex; index += 1) {
      paths.push(`photos/${city}/${padImageIndex(index)}.jpg`);
    }
  });
  return shuffle(paths);
}

function readDeck() {
  try {
    const savedDeck = JSON.parse(localStorage.getItem(deckStorageKey));
    if (Array.isArray(savedDeck) && savedDeck.length > 0) {
      return savedDeck;
    }
  } catch {
    try {
      localStorage.removeItem(deckStorageKey);
    } catch {
      // Le jeu reconstruira une pioche en memoire pour cette manche.
    }
  }
  return buildImageDeck();
}

function saveDeck(deck) {
  try {
    localStorage.setItem(deckStorageKey, JSON.stringify(deck));
  } catch {
    // Le jeu reste jouable sans persistance si le navigateur bloque localStorage.
  }
}

function drawImage() {
  const deck = readDeck();
  const path = deck.pop();
  saveDeck(deck.length === 0 ? buildImageDeck() : deck);
  return {
    path,
    city: path.split("/")[1],
  };
}

async function readLeaderboard() {
  try {
    const response = await fetch(leaderboardApiUrl);
    if (!response.ok) {
      throw new Error("Impossible de charger le leaderboard.");
    }
    const leaderboard = await response.json();
    fallbackLeaderboard = Array.isArray(leaderboard) ? leaderboard : [];
    return fallbackLeaderboard;
  } catch {
    return fallbackLeaderboard;
  }
}

async function saveLeaderboardEntry(entry) {
  const response = await fetch(leaderboardApiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(entry),
  });

  if (!response.ok) {
    throw new Error("Impossible d'enregistrer le score.");
  }

  const leaderboard = await response.json();
  fallbackLeaderboard = Array.isArray(leaderboard) ? leaderboard : fallbackLeaderboard;
  return fallbackLeaderboard;
}

function sortLeaderboard(leaderboard) {
  return [...leaderboard].sort((first, second) => {
    if (second.score !== first.score) {
      return second.score - first.score;
    }
    if (second.accuracy !== first.accuracy) {
      return second.accuracy - first.accuracy;
    }
    return first.createdAt - second.createdAt;
  });
}

async function renderLeaderboard(leaderboardEntries) {
  const entries = leaderboardEntries || await readLeaderboard();
  const leaderboard = sortLeaderboard(entries).slice(0, maxLeaderboardEntries);
  leaderboardList.innerHTML = "";
  emptyLeaderboard.hidden = leaderboard.length > 0;

  leaderboard.forEach((entry) => {
    const item = document.createElement("li");
    const name = document.createElement("strong");
    const details = document.createElement("span");

    name.textContent = entry.name;
    details.textContent = `${entry.score}/${roundLimit} - ${entry.accuracy}%`;

    item.append(name, details);
    leaderboardList.appendChild(item);
  });
}

function renderStats() {
  const accuracy = state.answered === 0 ? 0 : Math.round((state.correct / state.answered) * 100);
  scoreEl.textContent = state.score;
  roundEl.textContent = Math.min(state.round, roundLimit);
  roundLimitEl.textContent = roundLimit;
  streakEl.textContent = state.streak;
  accuracyEl.textContent = `${accuracy}%`;
}

function renderChoices() {
  choicesEl.innerHTML = "";
  cities.forEach((city) => {
    const button = document.createElement("button");
    button.className = "choice";
    button.type = "button";
    button.textContent = city;
    button.addEventListener("click", () => submitGuess(city));
    choicesEl.appendChild(button);
  });
}

function setChoicesLocked(locked) {
  [...choicesEl.children].forEach((button) => {
    button.disabled = locked;
  });
}

function loadRound() {
  const nextImage = drawImage();
  state.currentCity = nextImage.city;
  state.currentPath = nextImage.path;
  loadingEl.hidden = false;
  nextButton.hidden = true;
  endCard.hidden = true;
  feedbackEl.textContent = "Observe les indices visuels, puis choisis une ville.";
  renderChoices();
  setChoicesLocked(true);
  renderStats();

  imageEl.onload = () => {
    loadingEl.hidden = true;
    setChoicesLocked(false);
  };

  imageEl.onerror = () => {
    const fallbackImage = drawImage();
    state.currentCity = fallbackImage.city;
    state.currentPath = fallbackImage.path;
    imageEl.src = state.currentPath;
  };

  imageEl.src = state.currentPath;
}

function submitGuess(guess) {
  const isCorrect = guess === state.currentCity;
  state.answered += 1;

  if (isCorrect) {
    state.correct += 1;
    state.streak += 1;
    state.score += 1;
    feedbackEl.textContent = `Correct: ${state.currentCity}.`;
  } else {
    state.streak = 0;
    feedbackEl.textContent = `Rate: c'etait ${state.currentCity}.`;
  }

  [...choicesEl.children].forEach((button) => {
    if (button.textContent === state.currentCity) {
      button.classList.add("correct");
    } else if (button.textContent === guess) {
      button.classList.add("wrong");
    }
  });

  setChoicesLocked(true);
  renderStats();

  if (state.round >= roundLimit) {
    showFinalScore();
  } else {
    nextButton.hidden = false;
  }
}

function showFinalScore() {
  const accuracy = Math.round((state.correct / roundLimit) * 100);
  finalTitle.textContent = `${state.score} points`;
  finalCopy.textContent = `${state.correct}/${roundLimit} bonnes reponses, ${accuracy}% de precision. Un point par ville trouvee.`;
  state.scoreSubmitted = false;
  scoreForm.hidden = false;
  scoreForm.reset();
  playerNameInput.disabled = false;
  saveScoreButton.disabled = false;
  scoreSaveFeedback.textContent = "";
  endCard.hidden = false;
  nextButton.hidden = true;
}

async function saveCurrentScore(event) {
  event.preventDefault();
  const playerName = playerNameInput.value.trim().replace(/\s+/g, " ");

  if (state.scoreSubmitted || state.answered < roundLimit) {
    return;
  }

  if (!playerName) {
    scoreSaveFeedback.textContent = "Entre un pseudo pour enregistrer ton score.";
    return;
  }

  const entry = {
    name: playerName,
    score: state.score,
    accuracy: Math.round((state.correct / roundLimit) * 100),
    correct: state.correct,
    rounds: roundLimit,
    createdAt: Date.now(),
  };

  playerNameInput.disabled = true;
  saveScoreButton.disabled = true;
  scoreSaveFeedback.textContent = "Enregistrement...";

  try {
    const leaderboard = await saveLeaderboardEntry(entry);
    renderLeaderboard(leaderboard);
    state.scoreSubmitted = true;
    scoreSaveFeedback.textContent = "Score enregistre.";
  } catch {
    playerNameInput.disabled = false;
    saveScoreButton.disabled = false;
    scoreSaveFeedback.textContent = "Impossible d'enregistrer le score.";
  }
}

function nextRound() {
  state.round += 1;
  loadRound();
}

function restartGame() {
  state.round = 1;
  state.answered = 0;
  state.correct = 0;
  state.score = 0;
  state.streak = 0;
  state.scoreSubmitted = false;
  loadRound();
}

nextButton.addEventListener("click", nextRound);
scoreForm.addEventListener("submit", saveCurrentScore);
restartButton.addEventListener("click", restartGame);

renderLeaderboard();
loadRound();
