const root = document.querySelector("#app");
const dialog = document.querySelector("dialog");
const form = document.querySelector("form");
const notice = document.querySelector("#notice");
const title = form.elements.namedItem("title");
const course = form.elements.namedItem("course");
const date = form.elements.namedItem("date");
function projectFixture(source) {
    if (source.schemaVersion !== 1) throw Error("Formato de demonstração incompatível.");
    return {
        subjects: source.subjects.map((s)=>({
                ...s
            })),
        assignments: source.assignments.map((a)=>({
                ...a
            })),
        assessments: source.assessments.map((a)=>({
                ...a
            }))
    };
}
const response = await fetch("./semestre-aurora.json");
if (!response.ok) throw Error("Falha ao abrir a demonstração.");
const model = projectFixture(await response.json());
const format = (iso, options)=>new Intl.DateTimeFormat("pt-BR", options).format(new Date(iso + "T12:00:00"));
const short = (iso)=>format(iso, {
        day: "numeric",
        month: "short"
    });
const esc = (value)=>value.replace(/[&<>"']/g, (c)=>({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[c]);
let day = "2026-12-03";
let subject;
let anchor = "";
let origin = "";
let timer = 0;
function announce(message) {
    clearTimeout(timer);
    notice.textContent = message;
    timer = window.setTimeout(()=>notice.textContent = "", 3200);
}
function week() {
    const monday = new Date(day + "T12:00:00Z");
    monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
    return Array.from({
        length: 7
    }, (_, i)=>{
        const d = new Date(monday);
        d.setUTCDate(d.getUTCDate() + i);
        return d.toISOString().slice(0, 10);
    });
}
function dayButton(d) {
    const count = model.assignments.filter((a)=>a.dueDate === d).length + model.assessments.filter((a)=>a.date === d).length;
    const label = format(d, {
        dateStyle: "full"
    }) + ", " + count + (count === 1 ? " registro" : " registros");
    return `<button data-date="${d}" aria-label="${label}" aria-pressed="${d === day}"><small>${format(d, {
        weekday: "short"
    }).slice(0, 3)}</small><strong>${d.slice(-2)}</strong><span aria-hidden="true" class="mark">${count ? "●" : "&nbsp;"}</span></button>`;
}
function assignmentRow(a) {
    const s = model.subjects.find((s)=>s.id === a.subjectId);
    const action = subject ? `<button class="link" data-date="${a.dueDate}" data-item="${a.id}">Ver na agenda →</button>` : `<button class="link" data-course="${s.id}" data-item="${a.id}">${esc(s.name)} →</button>`;
    return `<article tabindex="-1" id="item-${a.id}" class="row ${a.id === anchor ? 'selected' : ''}"><small>Atividade · ${a.status === "completed" ? "Concluída" : "Pendente"}</small><h3>${esc(a.title)}</h3>${subject ? short(a.dueDate) + " · " : ""}${action}</article>`;
}
function render(focus) {
    document.title = (subject ? subject.name : "Agenda") + " · StudyCore";
    const dates = week();
    const tasks = model.assignments.filter((a)=>subject ? a.subjectId === subject.id : a.dueDate === day).sort((a, b)=>a.dueDate.localeCompare(b.dueDate));
    const exams = model.assessments.filter((a)=>subject ? a.subjectId === subject.id : a.date === day).sort((a, b)=>a.date.localeCompare(b.date));
    const folio = subject ? `<small>Disciplina · ${esc(subject.term ?? "")}</small><h1 class="course-title">${esc(subject.name)}</h1><button class="link back" data-return>← Voltar a ${short(day)}</button>` : `<div class="kicker">Agenda do semestre</div><strong class="day">${day.slice(-2)}</strong><h1>${format(day, {
        weekday: "long"
    })}</h1><p>${format(day, {
        month: "long",
        year: "numeric"
    })}</p>`;
    root.innerHTML = `<div class="spread"><div class="folio">${folio}</div><div>${subject ? "" : `<div class="line"><small>Semana de ${short(dates[0])} a ${short(dates[6])}</small><div class="turn"><button aria-label="Semana anterior" data-shift="-7">←</button><button aria-label="Próxima semana" data-shift="7">→</button></div></div><nav class="week" aria-label="Dias da semana">${dates.map(dayButton).join("")}</nav>`}
    <div class="line"><h2>${subject ? "Atividades do curso" : "Entregas do dia"}</h2><button class="primary" data-new>+ Agendar</button></div>
    ${tasks.map(assignmentRow).join("") || '<p class="empty">Nenhuma atividade agendada.</p>'}
    ${exams.length ? `<section class="section"><h2>Avaliações</h2>${exams.map((e)=>`<article class="row"><small>${short(e.date)} · ${e.grade === null ? "Sem nota" : "Nota " + e.grade.toLocaleString("pt-BR")}</small><h3>${esc(e.title)}</h3></article>`).join("")}</section>` : ""}
    ${subject ? "" : `<section class="section"><h2>Disciplinas</h2><div class="index">${model.subjects.map((s)=>`<button class="link" id="course-${s.id}" data-course="${s.id}">${esc(s.name)} →</button>`).join("")}</div></section>`}</div></div>`;
    if (focus) root.querySelector(focus)?.focus();
}
root.addEventListener("click", (e)=>{
    const button = e.target.closest("button");
    if (!button) return;
    const data = button.dataset;
    if (data.course) {
        subject = model.subjects.find((s)=>s.id === data.course);
        anchor = data.item ?? "";
        origin = anchor ? "#item-" + anchor : "#course-" + data.course;
        render(anchor ? "#item-" + anchor : "[data-return]");
    } else if (data.shift) {
        const next = new Date(day + "T12:00:00Z");
        next.setUTCDate(next.getUTCDate() + Number(data.shift));
        day = next.toISOString().slice(0, 10);
        anchor = "";
        render(`[data-shift="${data.shift}"]`);
    } else if (data.date) {
        subject = undefined;
        day = data.date;
        anchor = data.item ?? "";
        render(anchor ? "#item-" + anchor : `[data-date="${day}"]`);
    } else if ("return" in data) {
        subject = undefined;
        render(origin);
    } else if ("new" in data) {
        form.reset();
        title.setCustomValidity("");
        date.value = day;
        course.value = subject?.id ?? model.subjects[0].id;
        dialog.showModal();
    }
});
course.innerHTML = model.subjects.map((s)=>`<option value="${s.id}">${esc(s.name)}</option>`).join("");
document.querySelector("#cancel").addEventListener("click", ()=>dialog.close());
title.addEventListener("input", ()=>title.setCustomValidity(""));
form.addEventListener("submit", (e)=>{
    e.preventDefault();
    if (!title.value.trim()) {
        title.setCustomValidity("Informe um título.");
        title.reportValidity();
        return;
    }
    const activity = {
        id: crypto.randomUUID(),
        title: title.value.trim(),
        subjectId: course.value,
        dueDate: date.value,
        priority: "medium",
        status: "pending"
    };
    model.assignments.push(activity);
    anchor = activity.id;
    day = activity.dueDate;
    subject = undefined;
    dialog.close();
    render("#item-" + anchor);
    announce("Atividade agendada para " + short(day) + ".");
});
render();
