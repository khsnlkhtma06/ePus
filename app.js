"use strict";

const STORAGE_KEY = "epus-patients-v1";
const form = document.querySelector("#patient-form");
const birthDateInput = document.querySelector("#birth-date");
const ageInput = document.querySelector("#patient-age");
const visitDateInput = document.querySelector("#visit-date");
const formMessage = document.querySelector("#form-message");
const listElement = document.querySelector("#patient-list");
const emptyState = document.querySelector("#empty-state");
const emptyTitle = document.querySelector("#empty-title");
const emptyDescription = document.querySelector("#empty-description");
const searchInput = document.querySelector("#patient-search");

let patients = [];
let storageAvailable = true;

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function calculateAge(dateString, today = new Date()) {
  if (!dateString) return null;
  const parts = dateString.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [year, month, day] = parts;
  const birthDate = new Date(year, month - 1, day);
  if (
    birthDate.getFullYear() !== year ||
    birthDate.getMonth() !== month - 1 ||
    birthDate.getDate() !== day ||
    birthDate > today
  ) return null;
  let age = today.getFullYear() - year;
  if (
    today.getMonth() < month - 1 ||
    (today.getMonth() === month - 1 && today.getDate() < day)
  ) age -= 1;
  return age;
}

function formatDate(dateString) {
  if (!dateString) return "—";
  const [year, month, day] = dateString.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

function loadPatients() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === null) return [];
  const parsed = JSON.parse(saved);
  if (!Array.isArray(parsed)) throw new Error("Format data pasien tidak valid.");
  return parsed;
}

function showMessage(message, isError = false) {
  formMessage.textContent = message;
  formMessage.classList.toggle("error", isError);
}

function savePatients(nextPatients) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(nextPatients));
  patients = nextPatients;
  render();
}

function makePatientCell(patient) {
  const cell = document.createElement("td");
  const wrapper = document.createElement("div");
  wrapper.className = "patient-name-cell";

  const avatar = document.createElement("span");
  const palette = patient.gender === "Perempuan"
    ? ["#fff2e5", "#c7813e"]
    : ["#eaf4ef", "#458664"];
  avatar.className = "patient-avatar";
  avatar.style.backgroundColor = palette[0];
  avatar.style.color = palette[1];
  avatar.textContent = patient.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  avatar.setAttribute("aria-hidden", "true");

  const details = document.createElement("span");
  const name = document.createElement("span");
  name.className = "patient-name";
  name.textContent = patient.name;
  const subtitle = document.createElement("span");
  subtitle.className = "patient-subtitle";
  subtitle.textContent = patient.phone || "Pasien";
  details.append(name, subtitle);
  wrapper.append(avatar, details);
  cell.append(wrapper);
  return cell;
}

function render() {
  const searchTerm = searchInput.value.trim().toLocaleLowerCase("id-ID");
  const filtered = patients
    .filter((patient) => [patient.name, patient.phone, patient.address]
      .some((value) => (value || "").toLocaleLowerCase("id-ID").includes(searchTerm)))
    .sort((a, b) => b.visitDate.localeCompare(a.visitDate));

  listElement.replaceChildren();
  for (const patient of filtered.slice(0, 8)) {
    const row = document.createElement("tr");
    row.append(makePatientCell(patient));

    const ageCell = document.createElement("td");
    const age = calculateAge(patient.birthDate);
    ageCell.textContent = age === null ? "—" : `${age} tahun`;
    row.append(ageCell);

    const genderCell = document.createElement("td");
    const genderTag = document.createElement("span");
    genderTag.className = "gender-tag";
    genderTag.textContent = patient.gender;
    genderCell.append(genderTag);
    row.append(genderCell);

    const visitCell = document.createElement("td");
    visitCell.textContent = formatDate(patient.visitDate);
    row.append(visitCell);

    const actionCell = document.createElement("td");
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-button";
    deleteButton.dataset.patientId = patient.id;
    deleteButton.setAttribute("aria-label", `Hapus data ${patient.name}`);
    deleteButton.title = "Hapus pasien";
    deleteButton.textContent = "×";
    actionCell.append(deleteButton);
    row.append(actionCell);
    listElement.append(row);
  }

  document.querySelector("#total-patients").textContent = patients.length;
  const now = new Date();
  const thisMonth = patients.filter((patient) => {
    const visitDate = new Date(`${patient.visitDate}T00:00:00`);
    return visitDate.getFullYear() === now.getFullYear() && visitDate.getMonth() === now.getMonth();
  }).length;
  document.querySelector("#month-patients").textContent = thisMonth;
  const ages = patients.map((patient) => calculateAge(patient.birthDate)).filter((age) => age !== null);
  const averageAge = ages.length ? Math.round(ages.reduce((sum, age) => sum + age, 0) / ages.length) : null;
  document.querySelector("#average-age").textContent = averageAge ?? "—";
  document.querySelector("#visible-count").textContent = filtered.length;

  const hasResults = filtered.length > 0;
  emptyState.hidden = hasResults;
  listElement.closest("table").hidden = !hasResults;
  if (!hasResults && searchTerm) {
    emptyTitle.textContent = "Pasien tidak ditemukan";
    emptyDescription.textContent = "Coba kata kunci lain untuk mencari pasien.";
  } else {
    emptyTitle.textContent = "Belum ada data pasien";
    emptyDescription.textContent = "Pasien yang ditambahkan akan muncul di sini.";
  }
}

function updateAge() {
  const age = calculateAge(birthDateInput.value);
  ageInput.value = age === null ? "" : age;
}

birthDateInput.max = localDateString();
visitDateInput.value = localDateString();
document.querySelector("#today-label").textContent = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
}).format(new Date());

birthDateInput.addEventListener("input", updateAge);
searchInput.addEventListener("input", render);

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;

  const formData = new FormData(form);
  const age = calculateAge(formData.get("birthDate"));
  if (age === null) {
    showMessage("Tanggal lahir tidak valid atau berada di masa depan.", true);
    return;
  }

  const patient = {
    id: typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    name: String(formData.get("name")).trim(),
    birthDate: String(formData.get("birthDate")),
    gender: String(formData.get("gender")),
    phone: String(formData.get("phone")).trim(),
    bloodType: String(formData.get("bloodType")),
    visitDate: String(formData.get("visitDate")),
    address: String(formData.get("address")).trim(),
    complaint: String(formData.get("complaint")).trim(),
    createdAt: new Date().toISOString(),
  };

  try {
    savePatients([patient, ...patients]);
    form.reset();
    visitDateInput.value = localDateString();
    ageInput.value = "";
    showMessage("Data pasien berhasil disimpan di browser ini.");
  } catch (error) {
    showMessage(`Data gagal disimpan: ${error.message}`, true);
  }
});

listElement.addEventListener("click", (event) => {
  const button = event.target.closest("[data-patient-id]");
  if (!button) return;
  const nextPatients = patients.filter((patient) => patient.id !== button.dataset.patientId);
  try {
    savePatients(nextPatients);
    showMessage("Data pasien berhasil dihapus.");
  } catch (error) {
    showMessage(`Data gagal dihapus: ${error.message}`, true);
  }
});

try {
  patients = loadPatients();
} catch (error) {
  storageAvailable = false;
  form.querySelectorAll("input, select, textarea, button").forEach((control) => { control.disabled = true; });
  showMessage(`Data lokal tidak dapat dibaca: ${error.message}`, true);
}

if (!storageAvailable) {
  document.querySelector("#patient-search").disabled = true;
}
render();
