
const QUESTION_TIME = 15;

let allQuestions = [];
let quizQuestions = [];
let current = 0;
let score = 0;
let secondsLeft = QUESTION_TIME;
let timerId = null;
let locked = false;
let soundOn = true;
let answers = [];
let totalTimeLeft = 0;

const $ = id => document.getElementById(id);

const screens = ['home', 'quiz', 'results'];

function showScreen(name) {
  screens.forEach(screen => {
    $(screen).classList.toggle('active', screen === name);
  });

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
}

// LOAD QUESTIONS FROM JSON
async function loadQuestions() {
  try {
    const response = await fetch('./questions.json');

    if (!response.ok) {
      throw new Error('Could not load questions.json');
    }

    const data = await response.json();

    if (!Array.isArray(data) || !data.length) {
      throw new Error('Question file is empty or invalid');
    }

    allQuestions = data;

    $('availableCount').textContent = allQuestions.length;

    updateAvailable();

  } catch (error) {
    $('homeError').textContent =
      'Unable to load questions.json. Keep it in the same folder as index.html and run using a local server or deploy both files.';

    console.error(error);
  }
}

// FILTER QUESTIONS
function updateAvailable() {
  const category = $('category').value;
  const difficulty = $('difficulty').value;

  const filtered = allQuestions.filter(q =>
    (category === 'All' || q.category === category) &&
    (difficulty === 'All' || q.difficulty === difficulty)
  );

  $('availableCount').textContent = filtered.length;

  $('homeError').textContent =
    filtered.length ? '' : 'No questions match this selection.';
}

$('category').addEventListener('change', updateAvailable);
$('difficulty').addEventListener('change', updateAvailable);

// SOUND EFFECTS
function playTone(freq, duration = .12, type = 'sine') {
  if (!soundOn) return;

  try {
    const ctx = new (
      window.AudioContext || window.webkitAudioContext
    )();

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.value = freq;

    gain.gain.setValueAtTime(.08, ctx.currentTime);

    gain.gain.exponentialRampToValueAtTime(
      .001,
      ctx.currentTime + duration
    );

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + duration);

    osc.onended = () => ctx.close();

  } catch (error) {}
}

$('soundBtn').addEventListener('click', () => {
  soundOn = !soundOn;

  $('soundBtn').textContent =
    soundOn ? '🔊 Sound on' : '🔇 Sound off';
});

// START QUIZ
$('startBtn').addEventListener('click', () => {
  const category = $('category').value;
  const difficulty = $('difficulty').value;

  quizQuestions = allQuestions.filter(q =>
    (category === 'All' || q.category === category) &&
    (difficulty === 'All' || q.difficulty === difficulty)
  );

  if (!quizQuestions.length) {
    $('homeError').textContent =
      'No questions available for this selection.';
    return;
  }

  current = 0;
  score = 0;
  answers = [];
  totalTimeLeft = 0;

  showScreen('quiz');
  renderQuestion();
});

// DISPLAY QUESTION
function renderQuestion() {
  clearInterval(timerId);

  locked = false;
  secondsLeft = QUESTION_TIME;

  const q = quizQuestions[current];
  const total = quizQuestions.length;
  const progress = (current / total) * 100;

  $('categoryPill').textContent =
    q.category + ' · ' + q.difficulty;

  $('progressText').textContent =
    `Question ${current + 1} of ${total}`;

  $('progressPercent').textContent =
    `${Math.round(progress)}%`;

  $('progressBar').style.width = progress + '%';

  $('questionNumber').textContent =
    `QUESTION ${String(current + 1).padStart(2, '0')}`;

  $('questionText').textContent = q.question;

  $('feedback').className = 'feedback';
  $('feedback').innerHTML = '';

  $('nextBtn').disabled = true;

  $('nextBtn').textContent =
    current === total - 1
      ? 'See results →'
      : 'Next question →';

  $('options').innerHTML = '';

  q.options.forEach((option, index) => {
    const button = document.createElement('button');
    button.className = 'option';

    const letter = document.createElement('span');
    letter.className = 'letter';
    letter.textContent = String.fromCharCode(65 + index);

    const label = document.createElement('span');
    label.textContent = option;

    button.append(letter, label);

    button.addEventListener('click', () => {
      chooseAnswer(index, false);
    });

    $('options').appendChild(button);
  });

  updateTimer();

  timerId = setInterval(() => {
    secondsLeft--;
    updateTimer();

    if (secondsLeft <= 0) {
      chooseAnswer(null, true);
    }
  }, 1000);
}

// UPDATE TIMER
function updateTimer() {
  $('timer').textContent =
    `00:${String(secondsLeft).padStart(2, '0')}`;

  $('timer').classList.toggle(
    'low',
    secondsLeft <= 5
  );
}

// CHECK ANSWER
function chooseAnswer(selected, timedOut) {
  if (locked) return;

  locked = true;
  clearInterval(timerId);

  const q = quizQuestions[current];
  const correct = selected === q.correctIndex;

  if (correct) score++;

  totalTimeLeft += secondsLeft;

  answers.push({
    question: q,
    selected,
    correct,
    timedOut
  });

  [...$('options').children].forEach((button, index) => {
    button.disabled = true;

    if (index === q.correctIndex) {
      button.classList.add('correct');
    }

    if (index === selected && !correct) {
      button.classList.add('wrong');
    }
  });

  const feedback = $('feedback');

  feedback.className =
    'feedback show ' + (correct ? 'good' : 'bad');

  const heading =
    timedOut ? '⏰ Time is up!' :
    correct ? '✓ Correct answer!' :
    '✕ Not quite!';

  const chosen =
    selected === null
      ? 'No answer selected'
      : q.options[selected];

  feedback.innerHTML = `
    <strong>${heading}</strong>
    Your answer: ${escapeHTML(chosen)}<br>
    Correct answer: ${escapeHTML(q.options[q.correctIndex])}<br>
    ${escapeHTML(q.explain || '')}
  `;

  $('nextBtn').disabled = false;

  playTone(
    correct ? 660 : 220,
    .18,
    correct ? 'sine' : 'triangle'
  );
}

// SAFE HTML TEXT
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

// NEXT QUESTION
$('nextBtn').addEventListener('click', () => {
  if (!locked) return;

  if (current < quizQuestions.length - 1) {
    current++;
    renderQuestion();
  } else {
    showResults();
  }
});

// SHOW RESULTS
function showResults() {
  clearInterval(timerId);

  showScreen('results');

  const total = quizQuestions.length;
  const wrong = total - score;
  const percentage = Math.round(score / total * 100);

  $('scorePercent').textContent = percentage + '%';

  $('correctCount').textContent = score;
  $('wrongCount').textContent = wrong;
  $('timeCount').textContent = totalTimeLeft + 's';

  $('resultMessage').textContent =
    percentage === 100
      ? 'Perfect score! Excellent work.'
      : percentage >= 75
      ? 'Great job! You have a strong understanding.'
      : percentage >= 50
      ? 'Good effort! Review the explanations and keep improving.'
      : 'Keep practising. Every attempt helps you learn.';

  $('reviewCount').textContent = total + ' questions';

  $('reviewList').innerHTML = '';

  answers.forEach((answer, index) => {
    const item = document.createElement('article');
    item.className = 'review-item';

    const question = document.createElement('h3');
    question.textContent =
      `${index + 1}. ${answer.question.question}`;

    const yourAnswer = document.createElement('p');

    yourAnswer.className =
      answer.correct ? 'right' : 'wrong-text';

    yourAnswer.textContent =
      'Your answer: ' +
      (answer.selected === null
        ? 'Not answered'
        : answer.question.options[answer.selected]);

    const correctAnswer = document.createElement('p');
    correctAnswer.className = 'right';

    correctAnswer.textContent =
      'Correct answer: ' +
      answer.question.options[answer.question.correctIndex];

    const explanation = document.createElement('p');

    explanation.textContent =
      'Explanation: ' +
      (answer.question.explain || 'No explanation provided.');

    item.append(
      question,
      yourAnswer,
      correctAnswer,
      explanation
    );

    $('reviewList').appendChild(item);
  });

  playTone(880, .25);
}

// RESTART
$('restartBtn').addEventListener('click', () => {
  showScreen('home');
});

// HOME
$('homeBtn').addEventListener('click', () => {
  showScreen('home');
});

// INITIAL LOAD
loadQuestions();
