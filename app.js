const STORAGE_KEY = "dasi-jeongdap-v1";
const DEFAULT_SUBJECTS = ["정보처리기사", "한국사", "영어"];
const SUBJECT_COLORS = ["#9585de", "#e7a47d", "#7fbea1", "#81a9d5", "#dc8eae", "#cfb35f"];
const seedQuestions = [
  { id: "seed-1", subject: "정보처리기사", question: "정규화 과정 중 함수 종속성을 이용해 릴레이션을 분해하는 단계는 무엇인가요?", answer: "제2정규형(2NF)입니다. 부분 함수 종속을 제거해 기본키의 일부에만 종속되는 속성이 없도록 합니다.", memo: "제1정규형은 원자값, 제2정규형은 부분 함수 종속 제거!", createdAt: "2026-12-21T09:00:00.000Z", mastered: false, reviews: 0 },
  { id: "seed-2", subject: "한국사", question: "조선 후기 대동법을 전국적으로 확대 시행한 왕은 누구인가요?", answer: "숙종입니다. 광해군 때 경기도에서 처음 시행했고, 숙종 때 전국적으로 확대되었습니다.", memo: "처음은 광해군, 전국 확대는 숙종.", createdAt: "2026-12-19T09:00:00.000Z", mastered: false, reviews: 1 },
  { id: "seed-3", subject: "영어", question: "가정법 과거완료 문장에서 if절에 쓰이는 동사 형태는?", answer: "If + 주어 + had + 과거분사. 주절에는 would have + 과거분사를 씁니다.", memo: "과거 사실의 반대 가정: had p.p. / would have p.p.", createdAt: "2026-12-16T09:00:00.000Z", mastered: true, reviews: 2 }
];

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.questions) && Array.isArray(saved.subjects)) return saved;
  } catch (error) {
    console.warn("저장된 학습 데이터를 읽지 못했습니다.", error);
  }
  return { subjects: DEFAULT_SUBJECTS, questions: seedQuestions };
}

let state = loadState();
let activeView = "all";
let activeSubject = "";
let activeFilter = "all";
let toastTimer;

const $ = (selector) => document.querySelector(selector);
const questionList = $("#question-list");
const dialog = $("#question-dialog");
const form = $("#question-form");

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.error("학습 데이터를 저장하지 못했습니다.", error);
    showToast("저장 공간에 문제가 있어요. 브라우저 설정을 확인해주세요.");
  }
}

function dateLabel(value) {
  const date = new Date(value);
  return `${date.getFullYear()}. ${String(date.getMonth() + 1).padStart(2, "0")}. ${String(date.getDate()).padStart(2, "0")}`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

function renderSubjects() {
  const subjectCounts = state.subjects.map((subject) => ({
    subject,
    count: state.questions.filter((question) => question.subject === subject).length
  }));
  $("#subject-list").innerHTML = subjectCounts.map(({ subject, count }, index) => `
    <button class="subject-item ${activeSubject === subject ? "active" : ""}" data-subject="${escapeHtml(subject)}">
      <span class="subject-dot" style="--subject-color:${SUBJECT_COLORS[index % SUBJECT_COLORS.length]}"></span><span>${escapeHtml(subject)}</span><span>${count}</span>
    </button>`).join("");
  $("#subject-select").innerHTML = state.subjects.map((subject) => `<option value="${escapeHtml(subject)}">${escapeHtml(subject)}</option>`).join("");
  $("#subject-list").querySelectorAll("[data-subject]").forEach((button) => button.addEventListener("click", () => {
    activeSubject = activeSubject === button.dataset.subject ? "" : button.dataset.subject;
    activeView = "all";
    activeFilter = "all";
    syncNavigation();
    render();
  }));
}

function syncNavigation() {
  document.querySelectorAll(".nav-item").forEach((button) => button.classList.toggle("active", button.dataset.view === activeView));
  $("#breadcrumb-title").textContent = activeView === "review" ? "오늘의 복습" : activeView === "mastered" ? "완벽히 알겠어요" : activeSubject || "오답노트";
}

function renderStats() {
  const total = state.questions.length;
  const mastered = state.questions.filter((question) => question.mastered).length;
  const due = total - mastered;
  const percentage = total ? Math.round((mastered / total) * 100) : 0;
  $("#total-count").textContent = total;
  $("#due-count").textContent = due;
  $("#mastered-count").textContent = mastered;
  $("#nav-count").textContent = due;
  $("#mastery-caption").textContent = mastered ? "한 문제씩 정복하고 있어요" : "꾸준히 쌓아가는 중이에요";
  $("#progress-percent").textContent = `${percentage}%`;
  $("#progress-mastered").textContent = `${mastered}문제`;
  $("#progress-remaining").textContent = `${due}문제`;
  $("#progress-ring").style.background = `conic-gradient(#806ed8 ${percentage * 3.6}deg, #eeeaf9 ${percentage * 3.6}deg)`;
}

function getVisibleQuestions() {
  const query = $("#search-input").value.trim().toLocaleLowerCase();
  let questions = [...state.questions];
  if (activeView === "review") questions = questions.filter((question) => !question.mastered);
  if (activeView === "mastered") questions = questions.filter((question) => question.mastered);
  if (activeSubject) questions = questions.filter((question) => question.subject === activeSubject);
  if (activeFilter === "review") questions = questions.filter((question) => !question.mastered);
  if (activeFilter === "mastered") questions = questions.filter((question) => question.mastered);
  if (query) questions = questions.filter((question) => [question.question, question.answer, question.memo, question.subject].join(" ").toLocaleLowerCase().includes(query));
  questions.sort((a, b) => $("#sort-select").value === "oldest" ? new Date(a.createdAt) - new Date(b.createdAt) : new Date(b.createdAt) - new Date(a.createdAt));
  return questions;
}

function renderQuestions() {
  const questions = getVisibleQuestions();
  $("#list-count").textContent = `(${questions.length})`;
  $("#list-title").innerHTML = `${activeView === "review" ? "오늘의 복습 문제" : activeView === "mastered" ? "완벽히 아는 문제" : activeSubject ? `${escapeHtml(activeSubject)} 오답` : "내 오답 모아보기"} <span id="list-count">(${questions.length})</span>`;
  $("#empty-state").hidden = questions.length > 0;
  questionList.hidden = questions.length === 0;
  questionList.innerHTML = questions.map((question) => `
    <article class="question-card" data-id="${escapeHtml(question.id)}">
      <div class="question-card-top"><div class="card-meta"><span class="subject-tag">${escapeHtml(question.subject)}</span><span class="card-date">${dateLabel(question.createdAt)}</span></div>
        <div class="card-actions"><button class="text-action reveal-action" data-action="reveal">정답 보기</button><button class="text-action master-action" data-action="master">${question.mastered ? "복습하기" : "알겠어요 ✓"}</button><button class="text-action delete" data-action="delete" aria-label="오답 삭제">삭제</button></div></div>
      <p class="question-text">${escapeHtml(question.question)}</p>
      <div class="answer-box"><span class="answer-label">정답 & 핵심 개념</span><p class="answer-text">${escapeHtml(question.answer)}</p>${question.memo ? `<p class="memo-text">기억할 점 · ${escapeHtml(question.memo)}</p>` : ""}</div>
    </article>`).join("");
  questionList.querySelectorAll("[data-action]").forEach((button) => button.addEventListener("click", handleQuestionAction));
}

function render() {
  renderSubjects();
  renderStats();
  renderQuestions();
  syncNavigation();
  $("#filter-row").querySelectorAll("[data-filter]").forEach((button) => button.classList.toggle("selected", button.dataset.filter === activeFilter));
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
}

function handleQuestionAction(event) {
  const action = event.currentTarget.dataset.action;
  const card = event.currentTarget.closest(".question-card");
  const question = state.questions.find((item) => item.id === card.dataset.id);
  if (!question) return;
  if (action === "reveal") {
    card.classList.toggle("revealed");
    event.currentTarget.textContent = card.classList.contains("revealed") ? "정답 접기" : "정답 보기";
    question.reviews += 1;
    saveState();
  } else if (action === "master") {
    question.mastered = !question.mastered;
    saveState();
    render();
    showToast(question.mastered ? "완벽히 아는 문제로 이동했어요." : "복습 목록에 다시 추가했어요.");
  } else if (action === "delete") {
    state.questions = state.questions.filter((item) => item.id !== question.id);
    saveState();
    render();
    showToast("오답 기록을 삭제했어요.");
  }
}

function openDialog() {
  form.reset();
  renderSubjects();
  dialog.showModal();
  $("#question-form textarea").focus();
}

$("#open-form").addEventListener("click", openDialog);
$("#empty-add").addEventListener("click", openDialog);
$("#close-dialog").addEventListener("click", () => dialog.close());
$("#cancel-dialog").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  state.questions.unshift({
    id: globalThis.crypto?.randomUUID?.() || `q-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    subject: data.get("subject"),
    question: data.get("question").trim(),
    answer: data.get("answer").trim(),
    memo: data.get("memo").trim(),
    createdAt: new Date().toISOString(),
    mastered: false,
    reviews: 0
  });
  saveState();
  activeView = "all";
  activeSubject = "";
  activeFilter = "all";
  $("#search-input").value = "";
  dialog.close();
  render();
  showToast("새 오답을 기록했어요. 나중에 다시 복습해봐요!");
});

document.querySelectorAll(".nav-item").forEach((button) => button.addEventListener("click", () => {
  activeView = button.dataset.view;
  activeSubject = "";
  activeFilter = "all";
  syncNavigation();
  render();
}));

$("#filter-row").querySelectorAll("[data-filter]").forEach((button) => button.addEventListener("click", () => {
  activeFilter = button.dataset.filter;
  renderQuestions();
  $("#filter-row").querySelectorAll("[data-filter]").forEach((item) => item.classList.toggle("selected", item === button));
}));

$("#search-input").addEventListener("input", renderQuestions);
$("#sort-select").addEventListener("change", renderQuestions);
$("#add-subject").addEventListener("click", () => {
  const subject = window.prompt("새 과목 이름을 입력해주세요.");
  if (subject === null) return;
  const cleanSubject = subject.trim();
  if (!cleanSubject) { showToast("과목 이름을 입력해주세요."); return; }
  if (state.subjects.includes(cleanSubject)) { showToast("이미 등록된 과목이에요."); return; }
  state.subjects.push(cleanSubject);
  saveState();
  render();
  showToast(`${cleanSubject} 과목을 추가했어요.`);
});

const today = new Date();
$("#today-label").textContent = new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "long", day: "numeric", weekday: "short" }).format(today);
render();
